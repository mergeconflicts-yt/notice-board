-- Shop ownership is per-board, not "any board I belong to".
--
-- `can_access_pack()` returns true when any board the caller belongs to has a
-- co-member entitlement, which is right for keeping retired packs visible but
-- wrong for the shop's Owned/Use state: a pack bought by someone on another
-- board showed as Owned, could not be bought, and failed with not_entitled when
-- used on the selected board.
--
-- get_shop / get_pack_detail now take an optional p_board_id. `owned` uses
-- board_can_use(p_board_id, pack) for that board (with a direct-entitlement
-- fallback when no board is selected). can_access_pack stays only on the
-- retired/past-pack visibility checks.
--
-- ADD-ONLY migration (freeze in effect since the 2026-09-28 first push).

drop function if exists public.get_shop(integer, text);
drop function if exists public.get_pack_detail(text, integer, text);

CREATE OR REPLACE FUNCTION public.get_shop(
  p_renderer integer,
  p_region text,
  p_board_id uuid default null
)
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
          or case
            when p_board_id is not null then public.board_can_use(p_board_id, pc.id)
            else exists (
              select 1
              from public.user_entitlements e
              where e.user_id = auth.uid()
                and e.pack_id = pc.id
                and e.revoked_at is null
            )
          end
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
                or case
                  when p_board_id is not null then public.board_can_use(p_board_id, b.id)
                  else exists (
                    select 1
                    from public.user_entitlements e
                    where e.user_id = auth.uid()
                      and e.pack_id = b.id
                      and e.revoked_at is null
                  )
                end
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
  p_region text,
  p_board_id uuid default null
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
      and (
        (b.store_product_id is null and b.status <> 'draft')
        or case
          when p_board_id is not null then public.board_can_use(p_board_id, b.id)
          else exists (
            select 1
            from public.user_entitlements e
            where e.user_id = auth.uid()
              and e.pack_id = b.id
              and e.revoked_at is null
          )
        end
      )
    ) as is_owned,
    (
      b.kind <> 'bundle'
      and (
        (b.store_product_id is null and b.status <> 'draft')
        or public.can_access_pack(b.id)
      )
    ) as can_open_owned
  from base b
),
open_pack as (
  select *
  from visible
  where is_visible or can_open_owned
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
                or case
                  when p_board_id is not null then public.board_can_use(p_board_id, b.id)
                  else exists (
                    select 1
                    from public.user_entitlements e
                    where e.user_id = auth.uid()
                      and e.pack_id = b.id
                      and e.revoked_at is null
                  )
                end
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

revoke all on function public.get_shop(integer, text, uuid) from public, anon;
grant execute on function public.get_shop(integer, text, uuid) to authenticated;
revoke all on function public.get_pack_detail(text, integer, text, uuid) from public, anon;
grant execute on function public.get_pack_detail(text, integer, text, uuid) to authenticated;
