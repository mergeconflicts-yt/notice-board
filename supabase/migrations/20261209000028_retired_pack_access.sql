-- Retired packs stay usable for the people who already own them (and the
-- boards they share them with), without returning to the shop for sale.
--
-- Before this migration:
--   * pack_catalog / pack_art RLS only allowed status = 'live', so a retired
--     pack vanished for owners too — no tray art, no papers, no re-theming.
--   * get_shop's Owned chip only checked the caller's own entitlement, so a
--     board member who did not buy the pack could not see it either.
--
-- can_access_pack() is the shared check: a direct non-revoked entitlement, or
-- an entitlement held by anyone on a board the caller belongs to. Free Starter
-- stays accessible to everyone. Retired packs are still excluded from the
-- visible shop/category sections; they only appear under Owned.
--
-- ADD-ONLY migration (freeze in effect).

-- ---------------------------------------------------------------------------
-- Access helper
-- ---------------------------------------------------------------------------

create or replace function public.can_access_pack(p_pack_id text)
returns boolean
language sql
stable
security definer
set search_path = '' as $$
  select
    p_pack_id = 'starter'
    or exists (
      select 1
      from public.user_entitlements e
      where e.user_id = auth.uid()
        and e.pack_id = p_pack_id
        and e.revoked_at is null
    )
    or exists (
      select 1
      from public.board_members me
      join public.board_members other on other.board_id = me.board_id
      join public.user_entitlements e on e.user_id = other.user_id
      join public.boards b on b.id = me.board_id
      where me.user_id = auth.uid()
        and e.pack_id = p_pack_id
        and e.revoked_at is null
        and b.deleted_at is null
    );
$$;

revoke all on function public.can_access_pack(text) from public, anon;
grant execute on function public.can_access_pack(text) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS: retired packs are readable by people who can still use them
-- ---------------------------------------------------------------------------

drop policy if exists pack_catalog_select on public.pack_catalog;
create policy pack_catalog_select on public.pack_catalog
  for select to authenticated
  using (
    status = 'live'
    or (status = 'retired' and public.can_access_pack(id))
  );

drop policy if exists pack_art_select on public.pack_art;
create policy pack_art_select on public.pack_art
  for select to authenticated
  using (
    exists (
      select 1
      from public.pack_catalog c
      where c.id = pack_art.pack_id
        and (
          c.status = 'live'
          or (c.status = 'retired' and public.can_access_pack(c.id))
        )
    )
  );

-- ---------------------------------------------------------------------------
-- Re-apply a retired theme (owner only, still entitlement-checked)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_board_theme(p_board_id uuid, p_pack_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_role public.member_role;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  perform 1 from public.boards where id = p_board_id for update;
  if not exists (select 1 from public.boards where id = p_board_id and deleted_at is null) then
    raise exception 'not_member';
  end if;
  select role into v_role
  from public.board_members
  where board_id = p_board_id and user_id = auth.uid();
  if v_role is null then
    raise exception 'not_member';
  end if;
  if v_role is distinct from 'owner' then
    raise exception 'not_owner';
  end if;
  if p_pack_id is null then
    raise exception 'invalid_input';
  end if;
  if not exists (
    select 1 from public.pack_catalog
    where id = p_pack_id
      and (
        status = 'live'
        or (status = 'retired' and public.can_access_pack(p_pack_id))
      )
  ) then
    raise exception 'invalid_input';
  end if;
  if not public.board_can_use(p_board_id, p_pack_id) then
    raise exception 'not_entitled';
  end if;
  perform public.hit_rate_limit('item_write', 600, interval '1 hour');
  update public.boards
  set theme_pack = p_pack_id,
      updated_at = now()
  where id = p_board_id;
end;
$function$;


-- ---------------------------------------------------------------------------
-- Shop: keep retired-but-accessible packs in the Owned chip
--
-- Only the three "has a non-revoked entitlement" subqueries change: they now
-- call can_access_pack(), so a purchaser's board members see the retired pack
-- too. Live visibility, categories, pricing and hidden_for_update are
-- unchanged.
-- ---------------------------------------------------------------------------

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
      pc.store_product_id is null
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
          pc.store_product_id is null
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
