-- Review follow-ups: removed-member access, draft free packs, restore cap and
-- a cheaper list-entry RLS check.
--
-- * `entry_visible(board_id, item_id)` replaces the two definer calls per
--   list_entries row with one join (membership + live parent + live board).
-- * `restore_item` now respects the 500-live-item board cap (serialised with
--   post_item via the same per-board advisory lock).
-- * `get_shop` / `get_pack_detail` no longer treat a free draft pack as owned:
--   a zero store_product_id only counts while the pack is not draft.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

-- One lookup per list_entries row instead of is_member() + item_is_live().
create or replace function public.entry_visible(p_board_id uuid, p_item_id uuid)
returns boolean
language sql
stable
security definer
set search_path = '' as $$
  select exists (
    select 1
    from public.board_members m
    join public.boards b on b.id = m.board_id
    join public.items i on i.board_id = m.board_id and i.id = p_item_id
    where m.board_id = p_board_id
      and m.user_id = auth.uid()
      and b.deleted_at is null
      and i.deleted_at is null
      and (i.keep_until is null or i.keep_until > now())
  );
$$;

revoke all on function public.entry_visible(uuid, uuid) from public, anon;
grant execute on function public.entry_visible(uuid, uuid) to authenticated;

drop policy if exists list_entries_select on public.list_entries;
create policy list_entries_select on public.list_entries
  for select to authenticated
  using (public.entry_visible(board_id, item_id));

-- Restore is a create from the board's point of view: do not let it exceed
-- the live-item ceiling. The board lock order matches post_item.
create or replace function public.restore_item(p_id uuid)
returns void
language plpgsql
security definer
set search_path = '' as $$
declare
  v_row public.items%rowtype;
  v_caller_role public.member_role;
  v_live integer;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_row from public.items where id = p_id for update;
  if v_row.id is null then
    raise exception 'not_found';
  end if;
  if not public.is_member(v_row.board_id) then
    raise exception 'not_member';
  end if;
  if v_row.deleted_at is null then
    return; -- nothing to restore
  end if;
  -- Only the member who removed the post, or a current board owner, may
  -- bring it back: otherwise any member could undo another member's (or the
  -- owner's) moderation. Expiry-purge rows (deleted_by NULL) are owner-only.
  if v_row.deleted_by is distinct from auth.uid() then
    select role into v_caller_role
    from public.board_members
    where board_id = v_row.board_id and user_id = auth.uid();
    if v_caller_role is distinct from 'owner' then
      raise exception 'not_allowed';
    end if;
  end if;
  if v_row.deleted_at < now() - interval '30 days' then
    raise exception 'invalid_input';
  end if;

  perform pg_advisory_xact_lock(
    pg_catalog.hashtextextended('board-items:' || v_row.board_id::text, 0)
  );
  select count(*)::integer into v_live
  from public.items
  where board_id = v_row.board_id
    and deleted_at is null
    and (keep_until is null or keep_until > now());
  if v_live >= 500 then
    raise exception 'board_full';
  end if;

  perform public.hit_rate_limit('item_write', 600, interval '1 hour');
  update public.items
  set deleted_at = null,
      deleted_by = null,
      keep_until = case
        when v_row.keep_until is not null and v_row.keep_until < now()
        then now() + interval '2 days'
        else v_row.keep_until
      end,
      updated_by = auth.uid(),
      updated_at = now(),
      version = v_row.version + 1
  where id = p_id and version = v_row.version;
end;
$$;

revoke all on function public.restore_item(uuid) from public, anon;
grant execute on function public.restore_item(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.get_shop(p_renderer integer, p_region text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
with params as (
  select
    coalesce(p_renderer, 1) as renderer,
    nullif(upper(btrim(coalesce(p_region, ''))), '') as region,
    public.is_shop_tester() as tester,
    now() as at
),
category_base as (
  select c.*
  from public.shop_categories c, params p
  where (c.status = 'live' or (c.status = 'draft' and p.tester))
    and (c.available_from is null or c.available_from <= p.at)
    and (c.available_until is null or c.available_until > p.at)
    and (c.regions is null or (p.region is not null and p.region = any(c.regions)))
),
pack_base as (
  select pc.*
  from public.pack_catalog pc, params p
  where (pc.status = 'live' or (pc.status = 'draft' and p.tester))
    and (pc.available_from is null or pc.available_from <= p.at)
    and (pc.available_until is null or pc.available_until > p.at)
    and pc.min_renderer <= p.renderer
    and (pc.regions is null or (p.region is not null and p.region = any(pc.regions)))
    and (pc.kind <> 'bundle' or pc.featured)
),
pack_cards as (
  select pb.*, c.sort as cat_sort, c.card_tag as category_card_tag, false as hidden
  from pack_base pb
  left join category_base c on c.id = pb.category_id
),
visible_categories as (
  select c.*
  from category_base c
  where exists (
    select 1
    from pack_cards pc
    where pc.category_id = c.id and pc.kind <> 'bundle'
  )
),
visible_packs as (
  select pc.*
  from pack_cards pc
  where (pc.kind <> 'bundle' and pc.category_id in (select id from visible_categories))
     or (pc.kind = 'bundle' and pc.featured)
),
-- The Owned chip is the one place hidden packs may appear (retired, past
-- available_until, no longer in a visible category). Those rows are flagged
-- hidden so All/category sections can exclude them without a second request.
pack_union as (
  select * from visible_packs
  union all
  select pc.*, c.sort as cat_sort, c.card_tag as category_card_tag, true as hidden
  from public.pack_catalog pc
  cross join params p
  left join category_base c on c.id = pc.category_id
  where pc.kind <> 'bundle'
    and pc.min_renderer <= p.renderer
    and (
      (pc.store_product_id is null and pc.status <> 'draft')
      or public.can_access_pack(pc.id)
    )
    and not exists (select 1 from visible_packs vp where vp.id = pc.id)
),
pack_json as (
  select
    pc.id,
    coalesce(pc.cat_sort, 0) as cat_sort,
    pc.sort,
    jsonb_build_object(
      'id', pc.id,
      'categoryId', pc.category_id,
      'kind', pc.kind,
      'name', pc.name,
      'blurb', pc.blurb,
      'storeProductId', pc.store_product_id,
      'saleStoreProductId', case when s.sale_active then pc.sale_store_product_id else null end,
      'saleUntil', case when s.sale_active then pc.sale_until else null end,
      'saleLabel', case when s.sale_active then pc.sale_label else null end,
      'priceLabel', pc.price_label,
      'availableUntil', pc.available_until,
      'badgeText', pc.badge_text,
      'cardArt', ca.card_art,
      'cardBg', pc.card_bg,
      'cardTag', coalesce(pc.card_tag, pc.category_card_tag),
      'itemCount', (
        select count(*)::integer
        from public.pack_art a
        where a.pack_id = pc.id
          and a.status = 'live'
          and a.kind in ('magnet', 'sticker', 'paper')
      ),
      'bundleOf', to_jsonb(pc.bundle_of),
      'bundleItems', bi.bundle_items,
      'featured', pc.featured,
      'hidden', pc.hidden,
      'owned', (
        pc.kind <> 'bundle'
        and (
          (pc.store_product_id is null and pc.status <> 'draft')
          or public.can_access_pack(pc.id)
        )
      )
    ) as obj
  from pack_union pc
  cross join params p
  cross join lateral (
    select
      pc.sale_store_product_id is not null
      and (pc.sale_from is null or pc.sale_from <= p.at)
      and (pc.sale_until is null or pc.sale_until > p.at) as sale_active
  ) s
  cross join lateral (
    select case
      when pc.card_art is not null and cardinality(pc.card_art) > 0 then (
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
        from unnest(pc.card_art) with ordinality as u(art_id, ord)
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
          where pack_id = pc.id and status = 'live' and kind = 'magnet'
          order by sort, art_id
          limit 2
        ) a
      )
    end as card_art
  ) ca
  cross join lateral (
    select case
      when pc.kind = 'bundle' and pc.featured then (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'id', b.id,
              'name', b.name,
              'kind', b.kind,
              'storeProductId', b.store_product_id,
              'saleStoreProductId', case
                when b.sale_store_product_id is not null
                  and (b.sale_from is null or b.sale_from <= p.at)
                  and (b.sale_until is null or b.sale_until > p.at)
                then b.sale_store_product_id
                else null
              end,
              'owned', (
                (b.store_product_id is null and b.status <> 'draft')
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
        where b.id = any(coalesce(pc.bundle_of, '{}'::text[]))
      )
      else '[]'::jsonb
    end as bundle_items
  ) bi
),
hidden_for_update as (
  select count(*)::integer as n
  from public.pack_catalog pc, params p
  where pc.kind <> 'bundle'
    and (pc.status = 'live' or (pc.status = 'draft' and p.tester))
    and (pc.available_from is null or pc.available_from <= p.at)
    and (pc.available_until is null or pc.available_until > p.at)
    and (pc.regions is null or (p.region is not null and p.region = any(pc.regions)))
    and pc.min_renderer > p.renderer
    and exists (select 1 from category_base c where c.id = pc.category_id)
)
select jsonb_build_object(
  'categories', coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'id', c.id,
          'title', c.title,
          'chipLabel', c.chip_label,
          'cardTag', c.card_tag,
          'layout', c.layout
        ) order by c.sort, c.id
      )
      from visible_categories c
    ),
    '[]'::jsonb
  ),
  'packs', coalesce(
    (
      select jsonb_agg(pj.obj order by pj.cat_sort, pj.sort, pj.id)
      from pack_json pj
    ),
    '[]'::jsonb
  ),
  'hiddenForUpdate', (select n from hidden_for_update)
);
$function$;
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
      and ((b.store_product_id is null and b.status <> 'draft') or public.can_access_pack(b.id))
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
                (b.store_product_id is null and b.status <> 'draft')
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

revoke all on function public.get_shop(integer, text) from public, anon;
grant execute on function public.get_shop(integer, text) to authenticated;
revoke all on function public.get_pack_detail(text, integer, text) from public, anon;
grant execute on function public.get_pack_detail(text, integer, text) to authenticated;
