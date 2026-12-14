-- Family packs — one-off hosted catalogue script (NOT a migration).
--
-- Star chart keeps its 10 magnets and gains the four papers on its pack card.
-- Birthday and School days are new (14 pieces each: 4 papers + 10 magnets).
-- The hosted catalogue is maintained by hand (see supabase/seed.sql), so this
-- is not part of `supabase db push`. Run once after the art is uploaded:
--
--   1. Upload the baked art to the public `packs` bucket, keeping the same key
--      shape as the other packs:
--        PACK_ASSETS_VERSION=3 npm run bake:packs -- --pack star_chart
--        npm run bake:packs -- --pack birthday
--        npm run bake:packs -- --pack school_days
--      then upload dist/packs/<pack>/v<version>/* (body + _shadow, @1x/@2x/@3x).
--   2. Create the store products `com.fridgeboard.birthday` and
--      `com.fridgeboard.school_days` in RevenueCat / App Store Connect ($1.99).
--   3. Run this file in the Supabase SQL editor.
--
-- Checks at the bottom print 4 papers + 10 magnets per pack.

-- The Family section and chip (already seeded locally).
insert into public.shop_categories (id, title, chip_label, card_tag, layout, sort, status)
values ('family', 'Family', 'Family', 'Family', 'grid', 15, 'live')
on conflict (id) do update set
  title = excluded.title,
  chip_label = excluded.chip_label,
  card_tag = excluded.card_tag,
  layout = excluded.layout,
  sort = excluded.sort,
  status = excluded.status;

-- ---------------------------------------------------------------------------
-- Star chart — papers
-- ---------------------------------------------------------------------------
update public.pack_catalog
set spec = jsonb_set(
  jsonb_set(
    spec,
    '{papers}',
    $json$[
      { "id": "reward_chart", "name": "Reward chart", "bg": "#FFFCF2", "ink": "#4A3E22", "texture": "reward_chart" },
      { "id": "star_dots", "name": "Star dots", "bg": "#FFFDF6", "ink": "#3E362E", "texture": "star_dots" },
      { "id": "tick_boxes", "name": "Tick boxes", "bg": "#FFFDF7", "ink": "#3E3A32", "texture": "tick_boxes" },
      { "id": "certificate", "name": "Certificate", "bg": "#FFFCF3", "ink": "#4A3E22", "texture": "certificate" }
    ]$json$::jsonb
  ),
  '{preview}',
  '{"papers":[0,1,2,3]}'::jsonb
)
where id = 'star_chart';

-- ---------------------------------------------------------------------------
-- Birthday — new pack
-- ---------------------------------------------------------------------------
insert into public.pack_catalog (
  id, kind, name, blurb, status, sort, category_id, store_product_id,
  price_label, spec, card_art, card_bg, card_tag, featured, min_renderer, assets_version
)
values (
  'star_chart',
  'theme',
  'Star chart',
  'Gold stars, a reward jar and a chore chart for the week.',
  'live',
  10,
  'family',
  'com.fridgeboard.star_chart',
  '$1.99',
  $json${
    "door": {
      "light": "#F9E47A",
      "base": "#F2D24B",
      "shade": "#D9B52F",
      "handle": "chrome",
      "titleInk": "#3E362E",
      "name": "Sunny yellow"
    },
    "papers": [
      { "id": "reward_chart", "name": "Reward chart", "bg": "#FFFCF2", "ink": "#4A3E22", "texture": "reward_chart" },
      { "id": "star_dots", "name": "Star dots", "bg": "#FFFDF6", "ink": "#3E362E", "texture": "star_dots" },
      { "id": "tick_boxes", "name": "Tick boxes", "bg": "#FFFDF7", "ink": "#3E3A32", "texture": "tick_boxes" },
      { "id": "certificate", "name": "Certificate", "bg": "#FFFCF3", "ink": "#4A3E22", "texture": "certificate" }
    ],
    "magnets": [
      "sc_rewardjar", "sc_firstplace", "sc_welldone", "sc_smiley", "sc_medal",
      "sc_choretimer", "sc_superhelper", "sc_goldstar", "sc_crown", "sc_plusone"
    ],
    "stickers": []
  }$json$::jsonb,
  array['sc_rewardjar', 'sc_goldstar'],
  '#F2D24B',
  'Family',
  false,
  1,
  3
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

insert into public.pack_catalog (
  id, kind, name, blurb, status, sort, category_id, store_product_id,
  price_label, spec, card_art, card_bg, card_tag, featured, min_renderer, assets_version
)
values (
  'birthday',
  'theme',
  'Birthday',
  'A cake, a piñata and party bunting for the big day.',
  'live',
  20,
  'family',
  'com.fridgeboard.birthday',
  '$1.99',
  $json${
    "door": {
      "light": "#E2D4FB",
      "base": "#C9B6F2",
      "shade": "#A78FDF",
      "handle": "chrome",
      "titleInk": "#3E2E55",
      "name": "Party lilac"
    },
    "papers": [
      { "id": "invitation", "name": "Invitation", "bg": "#FFF9F6", "ink": "#463043", "texture": "invitation" },
      { "id": "sprinkles", "name": "Sprinkles", "bg": "#FFFDFB", "ink": "#3A3340", "texture": "sprinkles" },
      { "id": "wrapping_paper", "name": "Wrapping paper", "bg": "#FFFFFF", "ink": "#333A48", "texture": "wrapping_paper" },
      { "id": "candle_row", "name": "Candle row", "bg": "#FFFBF4", "ink": "#40383A", "texture": "candle_row" }
    ],
    "magnets": [
      "bd_cake", "bd_pinata", "bd_bunting", "bd_cones", "bd_lollipop",
      "bd_donut", "bd_goodybag", "bd_invite", "bd_badge", "bd_wish"
    ],
    "stickers": [],
    "preview": { "papers": [0, 1, 2, 3] }
  }$json$::jsonb,
  array['bd_cake', 'bd_pinata'],
  '#C9B6F2',
  'Family',
  false,
  1,
  1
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

-- ---------------------------------------------------------------------------
-- School days — new pack
-- ---------------------------------------------------------------------------
insert into public.pack_catalog (
  id, kind, name, blurb, status, sort, category_id, store_product_id,
  price_label, spec, card_art, card_bg, card_tag, featured, min_renderer, assets_version
)
values (
  'star_chart',
  'theme',
  'Star chart',
  'Gold stars, a reward jar and a chore chart for the week.',
  'live',
  10,
  'family',
  'com.fridgeboard.star_chart',
  '$1.99',
  $json${
    "door": {
      "light": "#F9E47A",
      "base": "#F2D24B",
      "shade": "#D9B52F",
      "handle": "chrome",
      "titleInk": "#3E362E",
      "name": "Sunny yellow"
    },
    "papers": [
      { "id": "reward_chart", "name": "Reward chart", "bg": "#FFFCF2", "ink": "#4A3E22", "texture": "reward_chart" },
      { "id": "star_dots", "name": "Star dots", "bg": "#FFFDF6", "ink": "#3E362E", "texture": "star_dots" },
      { "id": "tick_boxes", "name": "Tick boxes", "bg": "#FFFDF7", "ink": "#3E3A32", "texture": "tick_boxes" },
      { "id": "certificate", "name": "Certificate", "bg": "#FFFCF3", "ink": "#4A3E22", "texture": "certificate" }
    ],
    "magnets": [
      "sc_rewardjar", "sc_firstplace", "sc_welldone", "sc_smiley", "sc_medal",
      "sc_choretimer", "sc_superhelper", "sc_goldstar", "sc_crown", "sc_plusone"
    ],
    "stickers": []
  }$json$::jsonb,
  array['sc_rewardjar', 'sc_goldstar'],
  '#F2D24B',
  'Family',
  false,
  1,
  3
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

insert into public.pack_catalog (
  id, kind, name, blurb, status, sort, category_id, store_product_id,
  price_label, spec, card_art, card_bg, card_tag, featured, min_renderer, assets_version
)
values (
  'birthday',
  'theme',
  'Birthday',
  'A cake, a piñata and party bunting for the big day.',
  'live',
  20,
  'family',
  'com.fridgeboard.birthday',
  '$1.99',
  $json${
    "door": {
      "light": "#E2D4FB",
      "base": "#C9B6F2",
      "shade": "#A78FDF",
      "handle": "chrome",
      "titleInk": "#3E2E55",
      "name": "Party lilac"
    },
    "papers": [
      { "id": "invitation", "name": "Invitation", "bg": "#FFF9F6", "ink": "#463043", "texture": "invitation" },
      { "id": "sprinkles", "name": "Sprinkles", "bg": "#FFFDFB", "ink": "#3A3340", "texture": "sprinkles" },
      { "id": "wrapping_paper", "name": "Wrapping paper", "bg": "#FFFFFF", "ink": "#333A48", "texture": "wrapping_paper" },
      { "id": "candle_row", "name": "Candle row", "bg": "#FFFBF4", "ink": "#40383A", "texture": "candle_row" }
    ],
    "magnets": [
      "bd_cake", "bd_pinata", "bd_bunting", "bd_cones", "bd_lollipop",
      "bd_donut", "bd_goodybag", "bd_invite", "bd_badge", "bd_wish"
    ],
    "stickers": [],
    "preview": { "papers": [0, 1, 2, 3] }
  }$json$::jsonb,
  array['bd_cake', 'bd_pinata'],
  '#C9B6F2',
  'Family',
  false,
  1,
  1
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

insert into public.pack_catalog (
  id, kind, name, blurb, status, sort, category_id, store_product_id,
  price_label, spec, card_art, card_bg, card_tag, featured, min_renderer, assets_version
)
values (
  'school_days',
  'theme',
  'School days',
  'Backpack, lunch box and A+ work for the school week.',
  'live',
  30,
  'family',
  'com.fridgeboard.school_days',
  '$1.99',
  $json${
    "door": {
      "light": "#4FA3A8",
      "base": "#2E8C93",
      "shade": "#1F6B72",
      "handle": "chrome",
      "titleInk": "#F3FBFB",
      "name": "Locker teal"
    },
    "papers": [
      { "id": "handwriting", "name": "Handwriting lines", "bg": "#FFFFFF", "ink": "#33415C", "texture": "handwriting" },
      { "id": "permission_slip", "name": "Permission slip", "bg": "#FFFFFF", "ink": "#333B47", "texture": "permission_slip" },
      { "id": "blackboard", "name": "Blackboard", "bg": "#2C3A33", "ink": "#F2F6F2", "texture": "blackboard" },
      { "id": "composition", "name": "Composition", "bg": "#FFFFFF", "ink": "#33383D", "texture": "composition" }
    ],
    "magnets": [
      "sd_backpack", "sd_pencil", "sd_apple", "sd_lunchbox", "sd_crayons",
      "sd_globe", "sd_calculator", "sd_paint", "sd_aplus", "sd_homework"
    ],
    "stickers": [],
    "preview": { "papers": [0, 1, 2, 3] }
  }$json$::jsonb,
  array['sd_backpack', 'sd_apple'],
  '#2E8C93',
  'Family',
  false,
  1,
  1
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

-- ---------------------------------------------------------------------------
-- Pack art
-- ---------------------------------------------------------------------------
insert into public.pack_art (art_id, pack_id, kind, label, path, status, sort, type, w, h)
values
  ('bd_cake', 'birthday', 'magnet', 'Birthday cake', 'packs/birthday/v1/bd_cake@3x.webp', 'live', 10, 'object', 64, 64),
  ('bd_pinata', 'birthday', 'magnet', 'Piñata', 'packs/birthday/v1/bd_pinata@3x.webp', 'live', 20, 'object', 64, 64),
  ('bd_bunting', 'birthday', 'magnet', 'Bunting', 'packs/birthday/v1/bd_bunting@3x.webp', 'live', 30, 'object', 64, 64),
  ('bd_cones', 'birthday', 'magnet', 'Ice-cream cone', 'packs/birthday/v1/bd_cones@3x.webp', 'live', 40, 'object', 64, 64),
  ('bd_lollipop', 'birthday', 'magnet', 'Lollipop', 'packs/birthday/v1/bd_lollipop@3x.webp', 'live', 50, 'object', 64, 64),
  ('bd_donut', 'birthday', 'magnet', 'Sprinkle doughnut', 'packs/birthday/v1/bd_donut@3x.webp', 'live', 60, 'object', 64, 64),
  ('bd_goodybag', 'birthday', 'magnet', 'Goody bag', 'packs/birthday/v1/bd_goodybag@3x.webp', 'live', 70, 'object', 64, 64),
  ('bd_invite', 'birthday', 'magnet', 'Party invite', 'packs/birthday/v1/bd_invite@3x.webp', 'live', 80, 'object', 64, 64),
  ('bd_badge', 'birthday', 'magnet', 'It''s my birthday', 'packs/birthday/v1/bd_badge@3x.webp', 'live', 90, 'badge', 64, 64),
  ('bd_wish', 'birthday', 'magnet', 'Make a wish', 'packs/birthday/v1/bd_wish@3x.webp', 'live', 100, 'object', 64, 64),
  ('sd_backpack', 'school_days', 'magnet', 'Backpack', 'packs/school_days/v1/sd_backpack@3x.webp', 'live', 10, 'object', 64, 64),
  ('sd_pencil', 'school_days', 'magnet', 'Pencil', 'packs/school_days/v1/sd_pencil@3x.webp', 'live', 20, 'object', 64, 64),
  ('sd_apple', 'school_days', 'magnet', 'Apple', 'packs/school_days/v1/sd_apple@3x.webp', 'live', 30, 'object', 64, 64),
  ('sd_lunchbox', 'school_days', 'magnet', 'Lunch box', 'packs/school_days/v1/sd_lunchbox@3x.webp', 'live', 40, 'object', 64, 64),
  ('sd_crayons', 'school_days', 'magnet', 'Crayon box', 'packs/school_days/v1/sd_crayons@3x.webp', 'live', 50, 'object', 64, 64),
  ('sd_globe', 'school_days', 'magnet', 'Globe', 'packs/school_days/v1/sd_globe@3x.webp', 'live', 60, 'object', 64, 64),
  ('sd_calculator', 'school_days', 'magnet', 'Calculator', 'packs/school_days/v1/sd_calculator@3x.webp', 'live', 70, 'object', 64, 64),
  ('sd_paint', 'school_days', 'magnet', 'Paint palette', 'packs/school_days/v1/sd_paint@3x.webp', 'live', 80, 'object', 64, 64),
  ('sd_aplus', 'school_days', 'magnet', 'A+', 'packs/school_days/v1/sd_aplus@3x.webp', 'live', 90, 'badge', 64, 64),
  ('sd_homework', 'school_days', 'magnet', 'Homework', 'packs/school_days/v1/sd_homework@3x.webp', 'live', 100, 'object', 64, 64)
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

select pc.id, pc.name, pc.status, pc.category_id, pc.sort,
       jsonb_array_length(pc.spec -> 'papers') as papers,
       (select count(*) from public.pack_art a
         where a.pack_id = pc.id and a.kind = 'magnet' and a.status = 'live') as magnets
from public.pack_catalog pc
where pc.id in ('star_chart', 'birthday', 'school_days')
order by pc.sort;
