-- Seasonal packs — one-off hosted catalogue script (NOT a migration).
--
-- The pack catalogue on hosted is maintained by hand (see the header of
-- supabase/seed.sql), so these rows are not part of `supabase db push`.
-- Run this once against the hosted project after the art is uploaded:
--
--   1. Upload the baked art to the public `packs` bucket:
--        packs/lunar_new_year/v2/<art>@1x.webp, @2x, @3x and `_shadow` siblings
--      (`PACK_ASSETS_VERSION=2 npm run bake:packs -- --pack lunar_new_year`
--      writes dist/packs). v2 redraws the magnets so each one reads at 56 pt.
--   2. Create the store product `com.fridgeboard.lunar_new_year` in
--      RevenueCat / App Store Connect ($0.99, same tier as Christmas).
--   3. Run this file in the Supabase SQL editor (or `psql "$DATABASE_URL"`).
--
-- Christmas and New Year keep their magnets; only their papers change, to the
-- three papers on the pack cards: Candy stripe / Snowfall / Fair Isle and
-- Fireworks / Confetti / Streamers. Lunar New Year is new.

-- ---------------------------------------------------------------------------
-- Christmas — papers
-- ---------------------------------------------------------------------------
update public.pack_catalog
set spec = jsonb_set(
  jsonb_set(
    spec,
    '{papers}',
    $json$[
      { "id": "candy_stripe", "name": "Candy stripe", "bg": "#FBEEE9", "ink": "#8E241E", "texture": "candy_stripe" },
      { "id": "snowfall", "name": "Snowfall", "bg": "#FBFDFF", "ink": "#33566E", "texture": "snowfall" },
      { "id": "fair_isle", "name": "Fair Isle", "bg": "#FBF5E8", "ink": "#4A3A2E", "texture": "fair_isle", "header": "#C0392B" }
    ]$json$::jsonb
  ),
  '{preview}',
  '{"papers":[0,1,2]}'::jsonb
)
where id = 'christmas';

-- ---------------------------------------------------------------------------
-- New Year countdown — papers
-- ---------------------------------------------------------------------------
update public.pack_catalog
set spec = jsonb_set(
  jsonb_set(
    spec,
    '{papers}',
    $json$[
      { "id": "fireworks", "name": "Fireworks", "bg": "#1E2A4A", "ink": "#F6E7B0", "texture": "fireworks" },
      { "id": "confetti", "name": "Confetti", "bg": "#FFFFFF", "ink": "#22304A", "texture": "confetti" },
      { "id": "streamers", "name": "Streamers", "bg": "#FFFDF4", "ink": "#3A3A46", "texture": "streamers" }
    ]$json$::jsonb
  ),
  '{preview}',
  '{"papers":[0,1,2]}'::jsonb
)
where id = 'new_year';

-- ---------------------------------------------------------------------------
-- Lunar New Year — new pack (11 pieces: 3 papers + 8 magnets)
-- ---------------------------------------------------------------------------
insert into public.pack_catalog (
  id, kind, name, blurb, status, sort, category_id, store_product_id,
  price_label, spec, card_art, card_bg, card_tag, featured, min_renderer, assets_version
)
values (
  'lunar_new_year',
  'theme',
  'Lunar New Year',
  'Red envelopes, dumplings and a lucky goat for the new year.',
  'live',
  40,
  'seasonal',
  'com.fridgeboard.lunar_new_year',
  '$0.99',
  $json${
    "door": {
      "light": "#D0453A",
      "base": "#AE2A22",
      "shade": "#7B1813",
      "handle": "gold",
      "titleInk": "#FFF3DC",
      "name": "Lacquer red"
    },
    "papers": [
      { "id": "red_packet", "name": "Red packet", "bg": "#A11E18", "ink": "#FFF6E4", "texture": "red_packet" },
      { "id": "plum_blossom", "name": "Plum blossom", "bg": "#FDF7F4", "ink": "#5A3340", "texture": "plum_blossom" },
      { "id": "coin_lattice", "name": "Coin lattice", "bg": "#FBF3DE", "ink": "#5C4310", "texture": "coin_lattice" }
    ],
    "magnets": ["ln_envelope", "ln_lion", "ln_oranges", "ln_firecrackers", "ln_dumplings", "ln_fu", "ln_ingot", "ln_goat"],
    "stickers": [],
    "preview": { "papers": [0, 1, 2] }
  }$json$::jsonb,
  array['ln_envelope', 'ln_lion'],
  '#AE2A22',
  'Seasonal',
  false,
  1,
  2
)
on conflict (id) do update set
  kind = excluded.kind,
  name = excluded.name,
  blurb = excluded.blurb,
  status = excluded.status,
  sort = excluded.sort,
  category_id = excluded.category_id,
  store_product_id = excluded.store_product_id,
  price_label = excluded.price_label,
  spec = excluded.spec,
  card_art = excluded.card_art,
  card_bg = excluded.card_bg,
  card_tag = excluded.card_tag,
  featured = excluded.featured,
  min_renderer = excluded.min_renderer,
  assets_version = excluded.assets_version;

insert into public.pack_art (art_id, pack_id, kind, label, path, status, sort, type, w, h)
values
  ('ln_envelope', 'lunar_new_year', 'magnet', 'Red envelope', 'packs/lunar_new_year/v2/ln_envelope@3x.webp', 'live', 10, 'object', 64, 64),
  ('ln_lion', 'lunar_new_year', 'magnet', 'Lion dance head', 'packs/lunar_new_year/v2/ln_lion@3x.webp', 'live', 20, 'object', 64, 64),
  ('ln_oranges', 'lunar_new_year', 'magnet', 'Mandarin oranges', 'packs/lunar_new_year/v2/ln_oranges@3x.webp', 'live', 30, 'object', 64, 64),
  ('ln_firecrackers', 'lunar_new_year', 'magnet', 'Firecrackers', 'packs/lunar_new_year/v2/ln_firecrackers@3x.webp', 'live', 40, 'object', 64, 64),
  ('ln_dumplings', 'lunar_new_year', 'magnet', 'Dumplings', 'packs/lunar_new_year/v2/ln_dumplings@3x.webp', 'live', 50, 'object', 64, 64),
  ('ln_fu', 'lunar_new_year', 'magnet', 'Fu charm', 'packs/lunar_new_year/v2/ln_fu@3x.webp', 'live', 60, 'badge', 64, 64),
  ('ln_ingot', 'lunar_new_year', 'magnet', 'Gold ingot', 'packs/lunar_new_year/v2/ln_ingot@3x.webp', 'live', 70, 'object', 64, 64),
  ('ln_goat', 'lunar_new_year', 'magnet', 'Lucky goat', 'packs/lunar_new_year/v2/ln_goat@3x.webp', 'live', 80, 'object', 64, 64)
on conflict (art_id) do update set
  pack_id = excluded.pack_id,
  kind = excluded.kind,
  label = excluded.label,
  path = excluded.path,
  status = excluded.status,
  sort = excluded.sort,
  type = excluded.type,
  w = excluded.w,
  h = excluded.h;

-- Check: 3 papers + 8 magnets = 11 pieces, on the seasonal row.
select pc.id, pc.name, pc.status, pc.category_id, pc.sort,
       jsonb_array_length(pc.spec -> 'papers') as papers,
       (select count(*) from public.pack_art a
         where a.pack_id = pc.id and a.kind = 'magnet' and a.status = 'live') as magnets
from public.pack_catalog pc
where pc.id in ('christmas', 'new_year', 'lunar_new_year')
order by pc.sort;
