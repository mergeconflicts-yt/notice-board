-- Load hardening (review 2026-12-10, findings 12–17).
--
-- 12. `items.photo_path` had no index even though upload accounting and the
--     hourly intent sweep join/EXISTS on it. Add a partial index.
--
-- 13. `run_list_lifetime` wrote the item row unconditionally, so ticking a
--     pinned list (or another entry of an already-unchecked list) emitted a
--     realtime item event and made every open client re-read all entries.
--     Only write when `keep_until` actually changes, and always write
--     `updated_at` in that same update so delta catch-up still sees it.
--
-- 15. Add board-wide caps: 20 members and 500 live items. Both are checked
--     under a per-board lock so concurrent joins/posts cannot race the cap.
--
-- 16. `get_pack_detail` used to build the entire shop JSON then pick one pack.
--     It now evaluates visibility/ownership for the requested pack directly.
--
-- 17. `store_events` grew forever. Add a service-only purge function and a
--     daily pg_cron job; RevenueCat retries within minutes, so 90 days of
--     idempotency/audit history is ample.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

-- ---------------------------------------------------------------------------
-- 12. Photo-path lookup index
-- ---------------------------------------------------------------------------

create index if not exists items_photo_path_idx
  on public.items (photo_path)
  where photo_path is not null;

-- Stable pagination for board entry reads (`getEntries`).
create index if not exists list_entries_board_position_idx
  on public.list_entries (board_id, position, id);

-- ---------------------------------------------------------------------------
-- 13. List lifetime: write only when it changes
-- ---------------------------------------------------------------------------

create or replace function public.run_list_lifetime(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = '' as $$
declare
  v_deleted timestamptz;
  v_pinned boolean;
  v_current timestamptz;
  v_all_checked boolean;
  v_target timestamptz;
begin
  -- Callers normally hold this lock already; re-taking it here also makes the
  -- read/compute/write below safe if a future caller forgets.
  select deleted_at, pinned, keep_until
    into v_deleted, v_pinned, v_current
  from public.items
  where id = p_item_id
  for update;
  if v_deleted is not null then
    return;
  end if;

  if v_pinned then
    v_target := null;
  else
    select (count(*) > 0) and not exists (
      select 1
      from public.list_entries
      where item_id = p_item_id and checked_at is null
    )
    into v_all_checked
    from public.list_entries
    where item_id = p_item_id;
    v_target := case
      when v_all_checked then now() + interval '2 days'
      else null
    end;
  end if;

  -- The common case (pinned list, or a list with unchecked entries) is already
  -- `keep_until = NULL`: do not bump updated_at, so no realtime event and no
  -- client-wide entry re-read.
  if v_current is distinct from v_target then
    update public.items
    set keep_until = v_target,
        updated_at = now()
    where id = p_item_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 15. Board caps: members and live items
-- ---------------------------------------------------------------------------

create or replace function public.accept_invite(p_token_or_code text, p_display_name text default null)
returns uuid
language plpgsql
security definer
set search_path = '' as $$
declare
  v_norm text := public.normalise_invite_code(p_token_or_code);
  v_inv public.invites%rowtype;
  v_board_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  -- Find the board without locking, then take the board lock before the invite
  -- lock. This matches delete_board/leave_board (board -> invite) and avoids
  -- the invite -> board deadlock the old order had.
  select board_id into v_board_id
  from public.invites
  where token_hash = extensions.digest(coalesce(p_token_or_code, ''), 'sha256')
     or code_hash = extensions.digest(v_norm, 'sha256');
  if v_board_id is not null then
    perform 1 from public.boards where id = v_board_id for update;
  end if;
  select * into v_inv
  from public.invites
  where token_hash = extensions.digest(coalesce(p_token_or_code, ''), 'sha256')
     or code_hash = extensions.digest(v_norm, 'sha256')
  for update;
  -- Check liveness now that the board is locked.
  -- Only failed lookups count toward invite_try (see preview_invite). A valid
  -- accept costs nothing; a wrong/expired/revoked code or a deleted board does.
  if v_inv.id is null
     or v_inv.revoked_at is not null
     or v_inv.expires_at <= now()
     or not exists (
       select 1 from public.boards
       where id = v_inv.board_id and deleted_at is null
     ) then
    perform public.hit_rate_limit('invite_try', 10, interval '1 hour');
    return null;
  end if;
  -- Blocked members stay out silently (same NULL as an invalid invite, so the
  -- error never reveals the block). Unblocking does not re-add membership;
  -- the person rejoins with a fresh invite link.
  if exists (
    select 1 from public.board_blocks
    where board_id = v_inv.board_id and user_id = auth.uid()
  ) then
    return null;
  end if;

  -- Cap realtime fan-out/payload size. The board row is locked above, so two
  -- new members cannot both pass the last slot. An existing member re-accepting
  -- the link stays idempotent even when the board is full.
  if not exists (
    select 1 from public.board_members
    where board_id = v_inv.board_id and user_id = auth.uid()
  ) and (
    select count(*) from public.board_members
    where board_id = v_inv.board_id
  ) >= 20 then
    raise exception 'board_member_limit';
  end if;

  insert into public.board_members (board_id, user_id, role)
  values (v_inv.board_id, auth.uid(), 'member')
  on conflict (board_id, user_id) do nothing;
  if p_display_name is not null then
    if char_length(btrim(p_display_name)) not between 1 and 40 then
      raise exception 'invalid_input';
    end if;
    update public.profiles
    set display_name = btrim(p_display_name)
    where id = auth.uid();
  end if;
  return v_inv.board_id;
end;
$$;

revoke all on function public.accept_invite(text, text) from public, anon;
grant execute on function public.accept_invite(text, text) to authenticated;

create or replace function public.post_item(
  p_id uuid,
  p_board_id uuid,
  p_type public.item_type,
  p_color public.item_color,
  p_body text,
  p_title text,
  p_event_at timestamptz,
  p_place text,
  p_photo_path text,
  p_pinned boolean default false,
  p_entries jsonb default null
)
returns public.items
language plpgsql
security definer
set search_path = '' as $$
declare
  v_item public.items%rowtype;
  v_tz text;
  v_new_id uuid;
  v_e record;
  v_eid text;
  v_etext text;
  v_pos integer := 0;
  v_live_items integer;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if not public.is_member(p_board_id) then
    raise exception 'not_member';
  end if;
  -- Reject NULLs explicitly: they would otherwise slip past the comparisons
  -- and fail later as a raw not-null or check-constraint error.
  if p_id is null or p_type is null or p_color is null then
    raise exception 'invalid_input';
  end if;
  select timezone into v_tz from public.boards where id = p_board_id;
  if p_type = 'date' and p_event_at is null then
    raise exception 'invalid_input';
  end if;
  -- event_at is dates only and must be a real instant: 'infinity' would
  -- otherwise mean "never expires". title is list/date, place is date.
  if p_event_at is not null and (p_type <> 'date' or not isfinite(p_event_at)) then
    raise exception 'invalid_input';
  end if;
  if p_title is not null and p_type not in ('list', 'date') then
    raise exception 'invalid_input';
  end if;
  if p_place is not null and p_type <> 'date' then
    raise exception 'invalid_input';
  end if;
  -- A photo_path belongs to a photo only, and must live under this item's
  -- folder. Otherwise a note could carry another board's path and the purge
  -- job would delete that board's file.
  if p_photo_path is not null then
    if p_type <> 'photo' then
      raise exception 'invalid_input';
    end if;
    if p_photo_path not like p_board_id::text || '/' || p_id::text || '/%' then
      raise exception 'invalid_input';
    end if;
    -- The path must come from a live upload intent issued to this caller for
    -- this exact item (consumes the intent, so a path cannot be linked twice
    -- or replayed onto another item). Retries of the same item id still pass.
    perform public._consume_photo_intent(p_board_id, p_id, p_photo_path);
  end if;
  if p_type = 'photo' and p_photo_path is null then
    raise exception 'invalid_input';
  end if;
  if p_type = 'note'
     and (p_body is null or char_length(btrim(p_body)) = 0) then
    raise exception 'invalid_input';
  end if;
  -- Column check constraints cap raw lengths; catch them as invalid_input.
  if p_body is not null and char_length(p_body) > 2000 then
    raise exception 'invalid_input';
  end if;
  if p_title is not null and char_length(p_title) > 120 then
    raise exception 'invalid_input';
  end if;
  if p_place is not null and char_length(p_place) > 120 then
    raise exception 'invalid_input';
  end if;
  if p_entries is not null then
    if jsonb_typeof(p_entries) != 'array' or p_type != 'list' then
      raise exception 'invalid_input';
    end if;
    if jsonb_array_length(p_entries) > 500 then
      raise exception 'invalid_input';
    end if;
  end if;
  perform public.hit_rate_limit('post_item', 300, interval '1 hour');

  -- 500 live items per board. A retry of an existing id skips the check, and
  -- a per-board advisory lock serialises concurrent new posts so they cannot
  -- all slip under the last slot.
  if not exists (select 1 from public.items where id = p_id) then
    perform pg_advisory_xact_lock(
      pg_catalog.hashtextextended('board-items:' || p_board_id::text, 0)
    );
    if not exists (select 1 from public.items where id = p_id) then
      select count(*)::integer into v_live_items
      from public.items
      where board_id = p_board_id
        and deleted_at is null
        and (keep_until is null or keep_until > now());
      if v_live_items >= 500 then
        raise exception 'board_full';
      end if;
    end if;
  end if;

  insert into public.items (
    id, board_id, type, color, body, title, event_at, place, photo_path,
    pinned, keep_until, created_by, updated_by
  )
  values (
    p_id, p_board_id, p_type, p_color, p_body, p_title, p_event_at, p_place,
    p_photo_path,
    coalesce(p_pinned, false),
    public.default_keep_until(p_type, p_event_at, coalesce(p_pinned, false), now(), v_tz),
    auth.uid(), auth.uid()
  )
  on conflict (id) do nothing
  returning id into v_new_id;
  -- Only insert entries when THIS call created the item. A re-post with an
  -- existing id (e.g. someone else's item, or a retry) must never attach
  -- entries to it.
  if p_entries is not null and v_new_id is not null then
    for v_e in select value from jsonb_array_elements(p_entries) loop
      if jsonb_typeof(v_e.value) != 'object' then
        raise exception 'invalid_input';
      end if;
      v_eid := v_e.value ->> 'id';
      v_etext := v_e.value ->> 'text';
      if v_eid is null
         or v_eid !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception 'invalid_input';
      end if;
      if v_etext is null or char_length(btrim(v_etext)) not between 1 and 200 then
        raise exception 'invalid_input';
      end if;
      insert into public.list_entries (id, item_id, board_id, text, position, created_by)
      values (v_eid::uuid, p_id, p_board_id, btrim(v_etext), v_pos, auth.uid())
      on conflict (id) do nothing;
      v_pos := v_pos + 1;
    end loop;
  end if;
  select * into v_item
  from public.items
  where id = p_id and board_id = p_board_id;
  if v_item.id is null then
    -- The id is taken by another board's row: retries must reuse their own id.
    raise exception 'invalid_input';
  end if;
  return v_item;
end;
$$;

revoke all on function public.post_item(uuid, uuid, item_type, item_color, text, text, timestamptz, text, text, boolean, jsonb) from public, anon;
grant execute on function public.post_item(uuid, uuid, item_type, item_color, text, text, timestamptz, text, text, boolean, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 16. Pack detail: evaluate one pack, not the whole shop
-- ---------------------------------------------------------------------------

create or replace function public.get_pack_detail(
  p_pack_id text,
  p_renderer integer,
  p_region text
)
returns jsonb
language sql
stable
security definer
set search_path = '' as $$
with params as (
  select
    coalesce(p_renderer, 1) as renderer,
    nullif(upper(btrim(coalesce(p_region, ''))), '') as region,
    public.is_shop_tester() as tester,
    now() as at
),
candidate as (
  select pc.*, p.renderer, p.region, p.tester, p.at
  from public.pack_catalog pc, params p
  where pc.id = p_pack_id
    and pc.min_renderer <= p.renderer
),
base as (
  select
    c.*,
    (c.status = 'live' or (c.status = 'draft' and c.tester)) as status_ok,
    (c.available_from is null or c.available_from <= c.at) as from_ok,
    (c.available_until is null or c.available_until > c.at) as until_ok,
    (c.regions is null or (c.region is not null and c.region = any(c.regions))) as region_ok
  from candidate c
),
visible as (
  select
    b.*,
    (
      b.status_ok and b.from_ok and b.until_ok and b.region_ok
      and (b.kind <> 'bundle' or b.featured)
      and (
        (b.kind = 'bundle' and b.featured)
        or (
          b.kind <> 'bundle'
          and exists (
            select 1
            from public.shop_categories c
            where c.id = b.category_id
              and (c.status = 'live' or (c.status = 'draft' and b.tester))
              and (c.available_from is null or c.available_from <= b.at)
              and (c.available_until is null or c.available_until > b.at)
              and (c.regions is null or (b.region is not null and b.region = any(c.regions)))
              and exists (
                select 1
                from public.pack_catalog vp
                where vp.category_id = c.id
                  and vp.kind <> 'bundle'
                  and (vp.status = 'live' or (vp.status = 'draft' and b.tester))
                  and (vp.available_from is null or vp.available_from <= b.at)
                  and (vp.available_until is null or vp.available_until > b.at)
                  and vp.min_renderer <= b.renderer
                  and (vp.regions is null or (b.region is not null and b.region = any(vp.regions)))
              )
          )
        )
      )
    ) as is_visible,
    (
      b.kind <> 'bundle'
      and (b.store_product_id is null or public.can_access_pack(b.id))
    ) as is_owned
  from base b
),
open_pack as (
  select *
  from visible
  where is_visible or is_owned
)
select (
  select jsonb_build_object(
    'pack', jsonb_build_object(
      'id', o.id,
      'categoryId', o.category_id,
      'kind', o.kind,
      'name', o.name,
      'blurb', o.blurb,
      'storeProductId', o.store_product_id,
      'saleStoreProductId', case when s.sale_active then o.sale_store_product_id else null end,
      'saleUntil', case when s.sale_active then o.sale_until else null end,
      'saleLabel', case when s.sale_active then o.sale_label else null end,
      'priceLabel', o.price_label,
      'availableUntil', o.available_until,
      'badgeText', o.badge_text,
      'cardArt', ca.card_art,
      'cardBg', o.card_bg,
      'cardTag', coalesce(o.card_tag, c.card_tag),
      'itemCount', (
        select count(*)::integer
        from public.pack_art a
        where a.pack_id = o.id
          and a.status = 'live'
          and a.kind in ('magnet', 'sticker', 'paper')
      ),
      'bundleOf', to_jsonb(o.bundle_of),
      'bundleItems', bi.bundle_items,
      'featured', o.featured,
      'hidden', not o.is_visible,
      'owned', o.is_owned,
      'spec', o.spec
    ),
    'art', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'artId', a.art_id,
            'packId', a.pack_id,
            'kind', a.kind,
            'label', a.label,
            'path', a.path,
            'w', a.w,
            'h', a.h,
            'sort', a.sort
          ) order by a.sort, a.art_id
        )
        from public.pack_art a
        where a.pack_id = o.id
          and (
            a.status = 'live'
            or (a.status = 'draft' and public.is_shop_tester())
          )
      ),
      '[]'::jsonb
    )
  )
  from open_pack o
  cross join lateral (
    select
      o.sale_store_product_id is not null
      and (o.sale_from is null or o.sale_from <= o.at)
      and (o.sale_until is null or o.sale_until > o.at) as sale_active
  ) s
  left join public.shop_categories c on c.id = o.category_id
    and (c.status = 'live' or (c.status = 'draft' and o.tester))
    and (c.available_from is null or c.available_from <= o.at)
    and (c.available_until is null or c.available_until > o.at)
    and (c.regions is null or (o.region is not null and o.region = any(c.regions)))
  cross join lateral (
    select case
      when o.card_art is not null and cardinality(o.card_art) > 0 then (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'artId', a.art_id,
              'packId', a.pack_id,
              'kind', a.kind,
              'label', a.label,
              'path', a.path
            ) order by u.ord
          ),
          '[]'::jsonb
        )
        from unnest(o.card_art) with ordinality as u(art_id, ord)
        join public.pack_art a on a.art_id = u.art_id
        where u.ord <= 2
      )
      else (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'artId', a.art_id,
              'packId', a.pack_id,
              'kind', a.kind,
              'label', a.label,
              'path', a.path
            ) order by a.sort, a.art_id
          ),
          '[]'::jsonb
        )
        from (
          select *
          from public.pack_art
          where pack_id = o.id and status = 'live' and kind = 'magnet'
          order by sort, art_id
          limit 2
        ) a
      )
    end as card_art
  ) ca
  cross join lateral (
    select case
      when o.kind = 'bundle' and o.featured then (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'id', b.id,
              'name', b.name,
              'kind', b.kind,
              'storeProductId', b.store_product_id,
              'saleStoreProductId', case
                when b.sale_store_product_id is not null
                  and (b.sale_from is null or b.sale_from <= o.at)
                  and (b.sale_until is null or b.sale_until > o.at)
                then b.sale_store_product_id
                else null
              end,
              'owned', (
                b.store_product_id is null
                or public.can_access_pack(b.id)
              ),
              'cardArt', (
                select coalesce(
                  jsonb_agg(
                    jsonb_build_object(
                      'artId', ba.art_id,
                      'packId', ba.pack_id,
                      'kind', ba.kind,
                      'label', ba.label,
                      'path', ba.path
                    )
                  ),
                  '[]'::jsonb
                )
                from (
                  select *
                  from public.pack_art
                  where pack_id = b.id and status = 'live'
                  order by (kind = 'magnet') desc, sort, art_id
                  limit 1
                ) ba
              )
            ) order by b.sort, b.id
          ),
          '[]'::jsonb
        )
        from public.pack_catalog b
        where b.id = any(coalesce(o.bundle_of, '{}'::text[]))
      )
      else '[]'::jsonb
    end as bundle_items
  ) bi
);
$$;

revoke all on function public.get_pack_detail(text, integer, text) from public, anon;
grant execute on function public.get_pack_detail(text, integer, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 17. Store event retention
-- ---------------------------------------------------------------------------

create or replace function public.purge_store_events(p_keep_days integer default 90)
returns integer
language plpgsql
security definer
set search_path = '' as $$
declare
  v_deleted integer;
begin
  delete from public.store_events
  where received_at < now() - make_interval(days => greatest(coalesce(p_keep_days, 90), 1));
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.purge_store_events(integer) from public, anon, authenticated;
grant execute on function public.purge_store_events(integer) to service_role;

do $$
begin
  begin
    perform cron.unschedule('purge-store-events');
  exception when others then null;
  end;
  perform cron.schedule(
    'purge-store-events',
    '40 4 * * *',
    'select public.purge_store_events()'
  );
end
$$;

comment on function public.purge_store_events(integer) is
  'Delete RevenueCat event ids older than the retention window (default 90 days).';
