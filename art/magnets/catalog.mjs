// Magnet art source (docs/plan-magnets.md §2).
//
// Export the art as data: each entry is { id, pack, label, svg }, where `svg`
// is the inner markup for a 40×40 viewBox. Every shape must be a *closed,
// filled* form carrying the shared dark OUTLINE — thin line-only art barely
// shows the 3D lighting the bake script applies. Stickers live in
// ../stickers/catalog.mjs and are baked flat (no lighting).
//
// ids follow `<pack>_<name>`, lower-case (st_fuji, kt_tomatosack, in_chai…).

export const OUTLINE = 'stroke="#282620" stroke-width="1.5" stroke-linejoin="round"';

// Shared outline wrapping: every art function returns inner markup already
// stroked with OUTLINE so the bake script only has to add the filter.
const o = (attrs) => `${attrs} ${OUTLINE}`;

import { beadRing, burst, khi, pentagon, soft, sparkle, star5, steam, strap } from './helpers.mjs';

export const PACKS = [
  { id: 'starter', name: 'Starter', kind: 'theme' },
  { id: 'kitchen', name: 'Kitchen', kind: 'theme' },
  { id: 'star_chart', name: 'Star chart', kind: 'theme' },
  { id: 'birthday', name: 'Birthday', kind: 'theme' },
  { id: 'school_days', name: 'School days', kind: 'theme' },
  { id: 'japanese_stationery', name: 'Japanese stationery', kind: 'theme' },
  { id: 'cute', name: 'Cute originals', kind: 'theme' },
  { id: 'aesthetic', name: 'Aesthetic', kind: 'theme' },
  { id: 'dorm', name: 'Dorm life', kind: 'theme' },
  { id: 'diwali', name: 'Diwali', kind: 'theme' },
  { id: 'christmas', name: 'Christmas', kind: 'theme' },
  { id: 'new_year', name: 'New Year countdown', kind: 'theme' },
  { id: 'lunar_new_year', name: 'Lunar New Year', kind: 'theme' },
  { id: 'football', name: 'Matchday', kind: 'theme' },
  { id: 'travel_in', name: 'India', kind: 'travel' },
  { id: 'travel_tw', name: 'Taiwan', kind: 'travel' },
  { id: 'travel_jp', name: 'Japan', kind: 'travel' },
  { id: 'travel_th', name: 'Thailand', kind: 'travel' },
  { id: 'travel_us', name: 'USA', kind: 'travel' },
  { id: 'travel_gb', name: 'UK', kind: 'travel' },
];

const MAGNETS_ART = [
  // NOTE: st_fuji is photorealistic and owned by scripts/bake-fuji-photo.mjs
  // (cut from art/ref/fuji.jpeg.webp), not by this vector catalog. Run the
  // photo script after `npm run bake:packs -- --pack starter`.
  // --- Starter (bundled in the app) ---------------------------------------
  {
    id: 'st_boba',
    pack: 'starter',
    label: 'Bubble tea',
    svg: `
      <path ${o('d="M21.5 2.5 L23.7 3.8 L20.2 14.5 L18 13.2 Z"')} fill="#D63A3A"/>
      <path ${o('d="M12 15 H28 L26.2 32 Q25.8 34.5 23.2 34.5 H16.8 Q14.2 34.5 13.8 32 Z"')} fill="#EFD9B8"/>
      <path ${o('d="M11 15 C11 10.5 14.5 9 20 9 C25.5 9 29 10.5 29 15 Z"')} fill="#F3C2C8"/>
      <circle ${o('cx="16.3" cy="29.2" r="1.8"')} fill="#3A2A20"/>
      <circle ${o('cx="20" cy="30.6" r="1.8"')} fill="#3A2A20"/>
      <circle ${o('cx="23.4" cy="28.9" r="1.6"')} fill="#3A2A20"/>
      <circle ${o('cx="18.6" cy="27.3" r="1.4"')} fill="#3A2A20"/>
    `,
  },
  {
    id: 'st_bus',
    pack: 'starter',
    label: 'City bus',
    svg: `
      <rect ${o('x="5" y="11" width="30" height="18" rx="3"')} fill="#F2B134"/>
      <rect ${o('x="8" y="14.5" width="9" height="7" rx="1.2"')} fill="#BFE3F5"/>
      <rect ${o('x="19" y="14.5" width="9" height="7" rx="1.2"')} fill="#BFE3F5"/>
      <rect ${o('x="30" y="14.5" width="3.5" height="7" rx="1"')} fill="#BFE3F5"/>
      <circle ${o('cx="12" cy="31" r="3.4"')} fill="#3A3733"/>
      <circle ${o('cx="28" cy="31" r="3.4"')} fill="#3A3733"/>
      <circle ${o('cx="12" cy="31" r="1.2"')} fill="#CFCABB" stroke="none"/>
      <circle ${o('cx="28" cy="31" r="1.2"')} fill="#CFCABB" stroke="none"/>
    `,
  },
  {
    id: 'st_cat',
    pack: 'starter',
    label: 'Fridge cat',
    svg: `
      <path ${o('d="M11 13 L13 5 L18.5 9.5 Z"')} fill="#F7F3EA"/>
      <path ${o('d="M29 13 L27 5 L21.5 9.5 Z"')} fill="#F7F3EA"/>
      <ellipse ${o('cx="20" cy="21" rx="11.5" ry="10.5"')} fill="#F7F3EA"/>
      <ellipse ${o('cx="26" cy="17" rx="4" ry="3.4"')} fill="#EFB0B8" stroke="none"/>
      <circle ${o('cx="16" cy="20" r="1.7"')} fill="#282620" stroke="none"/>
      <circle ${o('cx="24" cy="20" r="1.7"')} fill="#282620" stroke="none"/>
      <path ${o('d="M18.6 24 L21.4 24 L20 26 Z"')} fill="#E88AA0" stroke="none"/>
      <path ${o('d="M15 26 q2 1.6 4 0 M21 26 q2 1.6 4 0"')} fill="none" stroke-linecap="round"/>
    `,
  },
  {
    id: 'st_shell',
    pack: 'starter',
    label: 'Seashell',
    svg: `
      <path ${o('d="M20 33 C10 33 6 24 8 16 C14 20 26 20 32 16 C34 24 30 33 20 33 Z"')} fill="#F3D9C6"/>
      <path ${o('d="M20 33 V15 M14 31 L16 17 M26 31 L24 17"')} fill="none" stroke-linecap="round"/>
    `,
  },

  // --- Kitchen ------------------------------------------------------------
  {
    id: 'kt_kettle',
    pack: 'kitchen',
    label: 'Kettle',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M12.6 16.8 C10.8 12.8 14 6.2 20 6.2 C26 6.2 29.2 12.8 27.4 16.8" fill="none" stroke="url(#jpSteel)" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M15.6 7.6 Q20 4.8 24.4 7.6" fill="none" stroke="#2B2620" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M13.4 15.4 C12.2 12.6 14.6 8.4 19 7.8" fill="none" stroke="rgba(255,255,255,.45)" stroke-width=".8" stroke-linecap="round"/>
      <ellipse ${soft('cx="12.4" cy="17.2" rx="1.8" ry="1.3"')} fill="url(#jpSteel)"/>
      <ellipse ${soft('cx="27.6" cy="17.2" rx="1.8" ry="1.3"')} fill="url(#jpSteel)"/>
      <path ${soft('d="M9.4 20 C9.4 14.8 14.4 12 20 12 C25.6 12 30.6 14.8 30.6 20 L29 31 Q28.2 34 24 34 H16 Q11.8 34 11 31 Z"')} fill="url(#scTeal)"/>
      <path ${soft('d="M14.6 14.2 Q14.6 10.8 20 10.8 Q25.4 10.8 25.4 14.2 Z"')} fill="url(#scTeal)"/>
      <circle ${soft('cx="20" cy="9.6" r="1.7"')} fill="url(#jpSteel)"/>
      <ellipse cx="19.4" cy="9.1" rx=".7" ry=".45" fill="#F7FAFC"/>
      <path ${soft('d="M28.4 20.2 Q31.8 18 33.8 13.4 L37 14.6 Q35.2 20.8 29.6 22.8 Z"')} fill="url(#jpSteel)"/>
      <ellipse cx="35.4" cy="14" rx="1.8" ry=".8" transform="rotate(-28 35.4 14)" fill="#4C545A"/>
      <path d="M35.8 14.3 L33.2 13.7" stroke="rgba(255,255,255,.55)" stroke-width=".8"/>
      <path d="M29.8 21.4 Q33.2 19.6 34.9 16" fill="none" stroke="rgba(255,255,255,.35)" stroke-width=".8"/>
      <rect ${soft('x="12.4" y="32.2" width="15.2" height="3.8" rx="1.8"')} fill="url(#jpSteel)"/>
      <path d="M13.4 33.2 H26.6" stroke="rgba(255,255,255,.45)" stroke-width=".8"/>
      <path d="M13.2 19 V30.4" stroke="rgba(255,255,255,.4)" stroke-width="2" stroke-linecap="round"/>
      ${khi(15.4, 16.4, 2.4, 5, 0.55)}
    `,
  },
  {
    id: 'kt_eggcarton',
    pack: 'kitchen',
    label: 'Egg tray',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M7 10.4 Q7 7.6 10 7.6 H30 Q33 7.6 33 10.4 V16 H7 Z"')} fill="url(#jpCream)"/>
      <rect ${soft('x="12.6" y="9" width="14.8" height="4.8" rx=".8"')} fill="#FFFDF7"/>
      <text x="20" y="12.6" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="3.4" fill="#5B7048">EGGS</text>
      <ellipse ${soft('cx="12.6" cy="17.6" rx="3.4" ry="4.4"')} fill="url(#scWhite)"/>
      <ellipse ${soft('cx="20" cy="16.6" rx="3.4" ry="4.6"')} fill="#F1DDB2"/>
      <ellipse ${soft('cx="27.4" cy="17.6" rx="3.4" ry="4.4"')} fill="url(#scWhite)"/>
      <path ${soft('d="M7 20.4 Q7 18 9.4 18 H30.6 Q33 18 33 20.4 V31.4 Q33 33.6 30.2 33.6 H9.8 Q7 33.6 7 31.4 Z"')} fill="url(#jpCream)"/>
      <path d="M13.8 19 V33 M20 19 V33 M26.2 19 V33 M7 26.4 H33" stroke="rgba(120,90,50,.22)" stroke-width=".8"/>
      <path d="M10 20.4 H30" stroke="rgba(255,255,255,.55)" stroke-width=".9"/>
      ${khi(11, 13.4, 1.2, 1.6, 0.45)}
      ${khi(28.8, 13.4, 1.2, 1.6, 0.45)}
    `,
  },
  {
    id: 'kt_friedegg',
    pack: 'kitchen',
    label: 'Fried egg',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M28 14.6 L36.4 5.4 L38 7 L30.2 16.6 Z"')} fill="#3A3733"/>
      <path d="M30 14.4 L37 6.4" stroke="rgba(255,255,255,.28)" stroke-width=".8" stroke-linecap="round"/>
      <circle ${soft('cx="18" cy="21" r="13.4"')} fill="url(#fbCharcoal)"/>
      <circle cx="18" cy="21" r="11.7" fill="#3B4046"/>
      <circle cx="18" cy="21" r="11.7" fill="none" stroke="#5C626B" stroke-width="1"/>
      <path ${soft('d="M11.8 18 Q14.6 12.6 20 14.2 Q27 13.4 27 20 Q29.2 26 22.8 28 Q17 30.4 13.4 25.6 Q10.6 21.6 11.8 18 Z"')} fill="url(#ktShell)"/>
      <circle ${soft('cx="19.4" cy="21" r="5.2"')} fill="url(#scYellowRadial)"/>
      <circle cx="19.4" cy="21" r="2.7" fill="#F5A623" opacity=".4"/>
      <path d="M8 19.4 A11.7 11.7 0 0 1 15 10.6" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.2" stroke-linecap="round"/>
      ${khi(16, 18.4, 2, 1.2, 0.65)}
    `,
  },
  {
    id: 'kt_crackegg',
    pack: 'kitchen',
    label: 'Cracked egg',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M9 15 Q13 8 18 12 Q21 14 20 19 L18 26 Q15 30 11 27 Q7 23 9 15 Z"')} fill="url(#ktShell)"/>
      <path ${soft('d="M25 13 Q31 11 33 17 Q35 23 30 27 Q26 29 24 25 L22 19 Q21 15 25 13 Z"')} fill="url(#ktShell)"/>
      <circle ${soft('cx="20" cy="22" r="5.2"')} fill="url(#scYellowRadial)"/>
      <path d="M14 15 L17 18 L15 20" fill="none" stroke="rgba(120,90,50,.4)" stroke-width=".8"/>
      ${khi(11, 14, 1.6, 2.6, 0.6)}
    `,
  },
  {
    id: 'kt_basket',
    pack: 'kitchen',
    label: 'Breakfast basket',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M9 20 Q9 7 20 7 Q31 7 31 20" fill="none" stroke="url(#ktBasket)" stroke-width="2.6" stroke-linecap="round"/>
      <circle ${soft('cx="14" cy="14" r="4.6"')} fill="url(#ktBread)"/>
      <path d="M13 10.4 Q16 8 18 10" fill="none" stroke="rgba(255,255,255,.45)" stroke-width=".8"/>
      <path ${soft('d="M19 14 Q23 4.6 30 8.2 Q26 14 20.6 16.4 Z"')} fill="url(#ktBread)"/>
      <path d="M22 10.4 L26 8.6 M23.4 12.4 L27.6 10.6" stroke="rgba(120,70,25,.35)" stroke-width=".6"/>
      <rect ${soft('x="24.4" y="13.4" width="6.2" height="6.6" rx="1"')} fill="#F7FBFD"/>
      <rect x="24.4" y="15.6" width="6.2" height="1.8" fill="#4C7FB8"/>
      <path ${soft('d="M7 19 H33 L30 31.6 Q29.4 34 26.4 34 H13.6 Q10.6 34 10 31.6 Z"')} fill="url(#ktBasket)"/>
      <path d="M8.6 21 H31.4 M9.2 24.4 H30.8 M9.8 27.8 H30.2 M10.4 31 H29.6" stroke="rgba(70,40,15,.45)" stroke-width=".8"/>
      <path d="M11 19.4 V32.4 M14 19.4 V33.2 M17 19.4 V33.6 M20 19.4 V33.6 M23 19.4 V33.6 M26 19.4 V33.2 M29 19.4 V32.4" stroke="rgba(90,55,20,.22)" stroke-width=".6"/>
      <path d="M7.4 19.4 H32.6" stroke="rgba(255,240,210,.6)" stroke-width="1"/>
      ${khi(10.4, 21, 1.8, 2.8, 0.35)}
    `,
  },
  {
    id: 'kt_tomatosack',
    pack: 'kitchen',
    label: 'Tomato sack',
    type: 'object',
    style: 'resin',
    svg: `
      <circle ${soft('cx="13.6" cy="13.2" r="3.6"')} fill="url(#scRed)"/>
      <circle ${soft('cx="20.2" cy="11.2" r="3.8"')} fill="url(#scRed)"/>
      <circle ${soft('cx="26.4" cy="13.4" r="3.4"')} fill="url(#scRed)"/>
      <path d="M13.6 9.6 L15.8 11.4 L13 10.8 Z M20.2 7.4 L22.4 9.2 L19.8 8.6 Z M26.4 9.8 L28.2 11.4 L26 10.8 Z" fill="#3B8F4A"/>
      <path ${soft('d="M8 18 Q8 15.8 10.2 15.8 H29.8 Q32 15.8 32 18 L30.6 32 Q30.4 34 28 34 H12 Q9.6 34 9.4 32 Z"')} fill="url(#ktBasket)"/>
      <path d="M8.6 20.4 H31.4 M9 24 H31 M9.6 27.6 H30.4 M10 31.2 H30 M11.4 18.2 V33.4 M14.8 18.2 V33.4 M18.4 18.2 V33.4 M21.8 18.2 V33.4 M25.4 18.2 V33.4 M28.8 18.2 V33.4" stroke="rgba(90,55,20,.28)" stroke-width=".7"/>
      <rect ${soft('x="12.6" y="22.4" width="14.8" height="6.6" rx="1"')} fill="#F6E3B8"/>
      <rect x="14" y="24" width="12" height="3.4" rx=".4" fill="none" stroke="rgba(90,55,20,.45)" stroke-width=".5"/>
      <text x="20" y="26.7" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="3.2" fill="#5A3A1E">TOMATO</text>
      <path d="M20 15.8 V18" stroke="rgba(90,55,20,.3)" stroke-width="1"/>
      ${khi(10.2, 19.6, 1.4, 2.4, 0.35)}
    `,
  },
  {
    id: 'kt_breadbag',
    pack: 'kitchen',
    label: 'Bread sack',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M11.4 13.6 Q11.4 9.6 15.4 9.6 H24.6 Q28.6 9.6 28.6 13.6 L27.4 34 H12.6 Z"')} fill="url(#ktBread)"/>
      <path d="M12.2 16.8 H27.8" stroke="rgba(120,70,25,.28)" stroke-width=".8"/>
      <path ${soft('d="M13 12.6 Q13 5.6 18.4 7.2 L17.4 13.8 Z"')} fill="url(#ktBread)"/>
      <path ${soft('d="M19.6 12.6 Q22.6 3.8 27.4 6.2 L24.4 14.4 Z"')} fill="url(#ktBread)"/>
      <path d="M15.2 8.8 L17.6 10 M17 6.6 L19.4 8 M22.8 8.6 L25.6 6.8" stroke="rgba(120,70,25,.4)" stroke-width=".6"/>
      <rect ${soft('x="13.2" y="22.6" width="13.6" height="7" rx=".8"')} fill="#F8E9C9"/>
      <rect x="14.4" y="24" width="11.2" height="4.2" rx=".3" fill="none" stroke="rgba(110,70,30,.5)" stroke-width=".5"/>
      <text x="20" y="27.3" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="3.4" fill="#5A3A1E">BREAD</text>
      <path d="M13 31 H27" stroke="rgba(120,70,25,.3)" stroke-width=".6"/>
      ${khi(12.6, 20, 1.4, 2.6, 0.4)}
    `,
  },
  {
    id: 'kt_toaster',
    pack: 'kitchen',
    label: 'Toaster',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="6.6" y="14.6" width="26.8" height="18.6" rx="5"')} fill="url(#bdMint)"/>
      <rect x="9" y="12.4" width="8" height="6.4" rx="1.6" fill="#2C3037"/>
      <rect x="23" y="12.4" width="8" height="6.4" rx="1.6" fill="#2C3037"/>
      <rect ${soft('x="10.2" y="6.4" width="6.2" height="9" rx="1.4"')} fill="url(#ktBread)"/>
      <rect ${soft('x="23.6" y="6.4" width="6.2" height="9" rx="1.4"')} fill="url(#ktBread)"/>
      <path d="M11 9.2 H15.4 M24.4 9.2 H28.8" stroke="rgba(255,255,255,.55)" stroke-width=".8"/>
      <rect x="8" y="19.6" width="24" height="1.4" fill="rgba(255,255,255,.35)"/>
      <rect x="10.6" y="21.4" width="1.8" height="8.6" rx=".9" fill="#2C3037"/>
      <rect x="10.2" y="23.4" width="2.6" height="2.2" rx=".8" fill="#3A3733"/>
      <circle ${soft('cx="27" cy="26" r="2.7"')} fill="#F7FAFA"/>
      <path d="M27 24.2 V26" stroke="#3A3733" stroke-width=".8" stroke-linecap="round"/>
      <circle cx="11.8" cy="34" r="1.5" fill="#2C3037"/>
      <circle cx="28.2" cy="34" r="1.5" fill="#2C3037"/>
      <path d="M9 16.6 H26" stroke="rgba(255,255,255,.5)" stroke-width="1" stroke-linecap="round"/>
      ${khi(10.4, 17.4, 2.6, 2, 0.45)}
    `,
  },
  {
    id: 'kt_whisk',
    pack: 'kitchen',
    label: 'Whisk',
    type: 'object',
    style: 'resin',
    svg: `
      <g transform="rotate(30 20 20)">
        <rect ${soft('x="17.2" y="27.8" width="5.6" height="10" rx="2.8"')} fill="url(#jpWood)"/>
        <path d="M18.5 29.8 V36" stroke="rgba(255,255,255,.4)" stroke-width="1" stroke-linecap="round"/>
        <rect ${soft('x="16.4" y="24" width="7.2" height="4.6" rx="1.5"')} fill="url(#jpSteel)"/>
        <path ${soft('d="M20 4 C26.6 4 31 9.4 31 15.4 C31 21.6 26 26.4 20 26.4 C14 26.4 9 21.6 9 15.4 C9 9.4 13.4 4 20 4 Z M20 6 C14.8 6 11.2 10.4 11.2 15.4 C11.2 20.4 15.2 24.4 20 24.4 C24.8 24.4 28.8 20.4 28.8 15.4 C28.8 10.4 25.2 6 20 6 Z"')} fill-rule="evenodd" fill="url(#jpSteel)"/>
        <path ${soft('d="M20 4.4 C23.2 4.4 25.2 9 25.2 15.4 C25.2 21.8 23.2 26 20 26 C16.8 26 14.8 21.8 14.8 15.4 C14.8 9 16.8 4.4 20 4.4 Z M20 6.2 C18 6.2 16.8 10 16.8 15.4 C16.8 20.6 18 24.2 20 24.2 C22 24.2 23.2 20.6 23.2 15.4 C23.2 10 22 6.2 20 6.2 Z"')} fill-rule="evenodd" fill="url(#jpSteel)" transform="rotate(20 20 15)"/>
        <path ${soft('d="M20 4.4 C23.2 4.4 25.2 9 25.2 15.4 C25.2 21.8 23.2 26 20 26 C16.8 26 14.8 21.8 14.8 15.4 C14.8 9 16.8 4.4 20 4.4 Z M20 6.2 C18 6.2 16.8 10 16.8 15.4 C16.8 20.6 18 24.2 20 24.2 C22 24.2 23.2 20.6 23.2 15.4 C23.2 10 22 6.2 20 6.2 Z"')} fill-rule="evenodd" fill="url(#jpSteel)" transform="rotate(-20 20 15)"/>
        <path d="M12.4 10.6 C11.4 13 11.4 17.4 12.6 20.4" fill="none" stroke="rgba(255,255,255,.5)" stroke-width=".7" stroke-linecap="round"/>
      </g>
    `,
  },
  {
    id: 'kt_jamjar',
    pack: 'kitchen',
    label: 'Jam jar',
    type: 'object',
    style: 'resin',
    svg: `
      <clipPath id="jamCap"><path d="M9.6 11.4 Q9.6 5.8 20 5.8 Q30.4 5.8 30.4 11.4 Z"/></clipPath>
      <path ${soft('d="M11.4 14 Q11.4 11.8 13.6 11.8 H26.4 Q28.6 11.8 28.6 14 V30.8 Q28.6 34 25.4 34 H14.6 Q11.4 34 11.4 30.8 Z"')} fill="url(#scGlass)"/>
      <path ${soft('d="M12.8 18 H27.2 V30.4 Q27.2 32.6 25.2 32.6 H14.8 Q12.8 32.6 12.8 30.4 Z"')} fill="url(#jpVermilion)"/>
      <path d="M13.4 18 H26.6" stroke="rgba(255,255,255,.4)" stroke-width=".8"/>
      <g clip-path="url(#jamCap)">
        <rect x="8" y="4.6" width="24" height="8" fill="#F7F3EA"/>
        <rect x="8" y="4.6" width="24" height="8" fill="#C0392B" opacity=".78"/>
        <path d="M11 4.6 V12.8 M15 4.6 V12.8 M19 4.6 V12.8 M23 4.6 V12.8 M27 4.6 V12.8 M8 7 V10 M8 10 V12.8 M8 4.6 H32 M8 7.4 H32 M8 10.4 H32" stroke="rgba(255,255,255,.75)" stroke-width="1.5"/>
      </g>
      <path ${soft('d="M9.6 11.4 Q9.6 5.8 20 5.8 Q30.4 5.8 30.4 11.4 Z"')} fill="none" stroke="rgba(120,20,16,.45)" stroke-width=".7"/>
      <path d="M9.2 11.4 H30.8" stroke="#8E241E" stroke-width="1.2"/>
      <rect ${soft('x="14" y="19.4" width="12" height="7.2" rx="1"')} fill="#FFFDF7"/>
      <text x="20" y="24.8" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="3.6" fill="#8E241E">JAM</text>
      <path d="M13 14.6 V29" stroke="rgba(255,255,255,.65)" stroke-width="1" stroke-linecap="round"/>
      ${khi(15.4, 14.4, 1.6, 1, 0.5)}
    `,
  },
  {
    id: 'kt_rollingpin',
    pack: 'kitchen',
    label: 'Rolling pin',
    type: 'object',
    style: 'resin',
    svg: `
      <g transform="rotate(-30 20 20)">
        <rect ${soft('x="10.6" y="15.2" width="18.8" height="9.4" rx="4.7"')} fill="url(#jpWood)"/>
        <rect ${soft('x="3.4" y="17.8" width="7.6" height="4.2" rx="2.1"')} fill="url(#ktBasket)"/>
        <rect ${soft('x="29" y="17.8" width="7.6" height="4.2" rx="2.1"')} fill="url(#ktBasket)"/>
        <path d="M13 17.4 H27 M13 22.4 H27" stroke="rgba(120,70,25,.25)" stroke-width=".7"/>
        <path d="M12.4 17.2 H27.4" stroke="rgba(255,255,255,.4)" stroke-width=".8"/>
        <ellipse cx="16.4" cy="17.6" rx="3.4" ry="1.5" fill="rgba(255,253,247,.4)"/>
        <ellipse cx="23.4" cy="19.4" rx="4" ry="1.6" fill="rgba(255,253,247,.32)"/>
        ${khi(13.4, 17, 2.6, 1.4, 0.35)}
      </g>
    `,
  },
  {
    id: 'kt_skewer',
    pack: 'kitchen',
    label: 'Candied fruit',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M8 32 L32 8" stroke="#C9A227" stroke-width="1.4" stroke-linecap="round"/>
      <circle ${soft('cx="13" cy="26" r="3"')} fill="url(#scRed)"/>
      <circle ${soft('cx="18" cy="21" r="3.2"')} fill="url(#scRed)"/>
      <circle ${soft('cx="23" cy="16" r="3.2"')} fill="url(#scRed)"/>
      <circle ${soft('cx="28" cy="11" r="3"')} fill="url(#scRed)"/>
      ${khi(11.5, 24.5, 1.2, 1.6, 0.65)}
      ${khi(21.5, 14.5, 1.2, 1.6, 0.65)}
    `,
  },
  {
    id: 'kt_espresso',
    pack: 'kitchen',
    label: 'Espresso',
    type: 'object',
    style: 'resin',
    svg: `
      <ellipse ${soft('cx="20" cy="29" rx="14" ry="4.5"')} fill="url(#scWhite)"/>
      <ellipse cx="20" cy="28.5" rx="10.6" ry="2.9" fill="#DCE8EE" opacity=".55"/>
      <path ${soft('d="M11 16 H25 L23.8 24 Q22.6 27 18.8 27 Q15 27 13.8 24 Z"')} fill="url(#scWhite)"/>
      <ellipse ${soft('cx="18" cy="16.4" rx="7.2" ry="2.3"')} fill="#FFFDF7"/>
      <ellipse cx="18" cy="16.7" rx="6" ry="1.8" fill="#5A3520"/>
      <ellipse cx="16.8" cy="16.4" rx="2.6" ry=".8" fill="#B97C43" opacity=".55"/>
      <path d="M25 18 Q31.8 18 31.6 21.8 Q31.4 24.8 25 24.4" fill="none" stroke="url(#jpSteel)" stroke-width="2"/>
      <path d="M27 30.2 L33.6 27.6" stroke="url(#jpSteel)" stroke-width="1.2" stroke-linecap="round"/>
      <ellipse cx="34" cy="27.2" rx="2.2" ry="1" fill="url(#jpSteel)"/>
      ${khi(13, 18, 2, 3, 0.55)}
    `,
  },
  {
    id: 'kt_milk',
    pack: 'kitchen',
    label: 'Milk carton',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M13 10 L27 10 L30 16 V33 H10 V16 Z"')} fill="url(#scWhite)"/>
      <path d="M13 10 L20 6 L27 10" fill="#E8F0F7" stroke="rgba(70,45,20,.38)" stroke-width=".6"/>
      <ellipse cx="20" cy="8.2" rx="1.7" ry=".9" fill="url(#scBlue)"/>
      <circle cx="16.4" cy="17.4" r=".8" fill="#2A3B4A"/>
      <circle cx="23.6" cy="17.4" r=".8" fill="#2A3B4A"/>
      <rect x="11" y="20" width="18" height="8" fill="url(#scBlue)"/>
      <text x="20" y="25.6" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="3.6" fill="#fff">MILK</text>
      <path d="M11 30 H29" stroke="#D9564A" stroke-width="2"/>
      ${khi(13, 12, 2, 4, 0.5)}
    `,
  },
  {
    id: 'kt_done',
    pack: 'kitchen',
    label: 'Done tick',
    type: 'badge',
    style: 'resin',
    svg: `
      <circle ${soft('cx="20" cy="20" r="16"')} fill="url(#scGreen)"/>
      <path d="M12 20 L18 26 L29 13" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
      ${khi(13, 11, 4, 2, 0.55)}
    `,
  },
  {
    id: 'kt_ovenmitt',
    pack: 'kitchen',
    label: 'Oven mitt',
    type: 'object',
    style: 'resin',
    svg: `
      <clipPath id="mittClip">
        <path d="M12.4 13.2 C12.4 8.2 15.8 5.4 20.4 5.4 C25.4 5.4 28.8 8.4 28.8 13.6 L28.8 27.6 H12.4 Z"/>
        <path d="M28.6 17.8 C32.8 16.6 34.6 19.2 33.8 22.2 C33 24.8 30.4 25.8 28.4 25 Z"/>
      </clipPath>
      <path ${soft('d="M28.6 17.8 C32.8 16.6 34.6 19.2 33.8 22.2 C33 24.8 30.4 25.8 28.4 25 Z"')} fill="url(#scRed)"/>
      <path ${soft('d="M12.4 13.2 C12.4 8.2 15.8 5.4 20.4 5.4 C25.4 5.4 28.8 8.4 28.8 13.6 L28.8 27.6 H12.4 Z"')} fill="url(#scRed)"/>
      <g clip-path="url(#mittClip)">
        <path d="M6 9 L20 23 M10 9 L24 23 M14 9 L28 23 M18 9 L32 23 M22 9 L36 23 M26 9 L40 23 M8 15 L18 25 M12 19 L22 29 M16 23 L26 33 M20 27 L30 37" fill="none" stroke="#fff" stroke-width=".7" opacity=".32"/>
      </g>
      <path d="M29.6 28.8 Q34.2 28 33.6 32.4" fill="none" stroke="#8E2A22" stroke-width="2.2" stroke-linecap="round"/>
      <rect ${soft('x="11" y="27" width="19.2" height="5.6" rx="2.2"')} fill="url(#jpCream)"/>
      <path d="M13.8 29.8 H27.4" stroke="#B9A98A" stroke-width="1" stroke-linecap="round" stroke-dasharray="1.2 1.4" opacity=".85"/>
      <path d="M14.6 8.4 Q16.8 6.4 19.6 6.8" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.2" stroke-linecap="round"/>
      ${khi(16.4, 10.4, 2.6, 1.6, 0.45)}
    `,
  },

  // --- Japanese stationery -------------------------------------------------
  // The pack's ten desk pieces (docs/prd-magents-stickers.md §6.3). Resin, one
  // top-left light, inline text kept to plain words (INK) so the bake stays
  // font independent.
  {
    id: 'jp_washitape',
    pack: 'japanese_stationery',
    label: 'Washi tape',
    type: 'object',
    style: 'resin',
    svg: `
      <circle ${soft('cx="15.8" cy="18.8" r="11"')} fill="url(#jpWashi)"/>
      <circle cx="15.8" cy="18.8" r="9.9" fill="none" stroke="rgba(150,80,100,.36)" stroke-width=".6"/>
      <circle cx="15.8" cy="18.8" r="8.5" fill="none" stroke="rgba(150,80,100,.32)" stroke-width=".6"/>
      <circle cx="15.8" cy="18.8" r="7.1" fill="none" stroke="rgba(150,80,100,.28)" stroke-width=".6"/>
      <circle ${soft('cx="15.8" cy="18.8" r="5.2"')} fill="url(#jpCardboard)"/>
      <circle cx="15.8" cy="18.8" r="2.3" fill="#6F5330"/>
      <circle cx="10.6" cy="12.4" r="1" fill="rgba(255,255,255,.66)"/>
      <circle cx="20.4" cy="10.6" r="1" fill="rgba(255,255,255,.62)"/>
      <circle cx="22.6" cy="19.4" r="1" fill="rgba(255,255,255,.6)"/>
      <circle cx="9.4" cy="24.2" r="1" fill="rgba(255,255,255,.64)"/>
      <circle cx="17.4" cy="26.2" r="1" fill="rgba(255,255,255,.6)"/>
      ${khi(8.8, 13, 2.2, 3.6, 0.45)}
    `,
  },
  {
    id: 'jp_onigiri',
    pack: 'japanese_stationery',
    label: 'Onigiri eraser',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M20 5.6 C23.2 5.6 24.8 7.6 26.4 10.8 L32.2 22 C34.2 26.2 32.4 30.2 28 31.2 H12 C7.6 30.2 5.8 26.2 7.8 22 L13.6 10.8 C15.2 7.6 16.8 5.6 20 5.6 Z"')} fill="url(#jpRice)"/>
      <path d="M13 14 L16 12 M15.4 17 L18.6 15.4 M23.8 12.6 L26.6 14.4 M24.4 17.6 L27.6 19.2 M10.6 21 L13.4 19.8 M29.6 23.6 L32 24.8" stroke="rgba(150,140,115,.32)" stroke-width=".7" stroke-linecap="round"/>
      <path ${soft('d="M12.6 22.4 H27.4 L26.6 30.2 Q25.8 31.2 23.8 31.2 H16.2 Q14.2 31.2 13.4 30.2 Z"')} fill="url(#jpNori)"/>
      <path d="M13.4 23.6 H26.6 L26.2 26 H13.8 Z" fill="#2B4726" opacity=".9"/>
      <path d="M14.4 24.6 H25.6" stroke="rgba(255,255,255,.16)" stroke-width=".7"/>
      <path d="M15 29.6 H25" stroke="rgba(0,0,0,.22)" stroke-width=".7"/>
      ${khi(13.8, 13, 2.4, 4.4, 0.55)}
    `,
  },
  {
    id: 'jp_hanko',
    pack: 'japanese_stationery',
    label: 'Hanko stamp',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M20 19.4 L30.4 20.4 L29.4 30.2 Q29.2 31.6 27.6 31.6 H21.2 Q19.6 31.6 19.4 30 L18.8 21.2 Z"')} fill="url(#jpCream)"/>
      <rect x="21.4" y="22.2" width="7.4" height="6" rx=".8" fill="none" stroke="#C0392B" stroke-width=".9"/>
      <rect x="23" y="23.6" width="3.8" height=".7" fill="#C0392B"/>
      <rect x="22.6" y="25.2" width="4.6" height=".7" fill="#C0392B"/>
      <rect x="23" y="26.8" width="3.8" height=".7" fill="#C0392B"/>
      <rect x="24.8" y="23" width=".7" height="4.4" fill="#C0392B"/>
      <g transform="rotate(-32 16 15)">
        <rect ${soft('x="12.6" y="2.8" width="7" height="13.8" rx="3"')} fill="#2C3037"/>
        <path d="M14.4 4.4 V14.6 M16.1 3.8 V15 M17.8 4.4 V14.6" stroke="rgba(255,255,255,.14)" stroke-width=".55"/>
        <circle cx="16.1" cy="5.8" r="1.2" fill="#D23B2B"/>
        <rect ${soft('x="12.6" y="15.8" width="7" height="2.3" rx=".8"')} fill="url(#jpBamboo)"/>
        <rect ${soft('x="12" y="18.1" width="8.2" height="2.1" rx=".9"')} fill="#B53024"/>
        <rect ${soft('x="11.8" y="20" width="8.6" height="3.2" rx="1.2"')} fill="url(#jpVermilion)"/>
        <path d="M12.4 22.6 H19.8" stroke="rgba(255,255,255,.28)" stroke-width=".7"/>
      </g>
      ${khi(13.6, 4.2, 1.2, 2.4, 0.4)}
    `,
  },
  {
    id: 'jp_inkbottle',
    pack: 'japanese_stationery',
    label: 'Ink bottle',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="15" y="2.8" width="10" height="7" rx="2"')} fill="#2C3037"/>
      <path d="M16 4.2 V9 M18.2 3.6 V9.2 M20.4 3.6 V9.2 M22.6 3.6 V9.2 M24.6 4.2 V9" stroke="rgba(255,255,255,.14)" stroke-width=".55"/>
      <rect ${soft('x="16.6" y="9.4" width="6.8" height="4" rx="1"')} fill="url(#jpSteel)"/>
      <path ${soft('d="M11.4 14.6 Q11.4 12.8 13.4 12.8 H26.6 Q28.6 12.8 28.6 14.6 V30.8 Q28.6 34 25.4 34 H14.6 Q11.4 34 11.4 30.8 Z"')} fill="url(#jpPorcelain)"/>
      <rect ${soft('x="13.5" y="16.2" width="13" height="11.8" rx="2"')} fill="url(#jpInk)"/>
      <rect x="15.2" y="19.2" width="9.6" height="6" rx="1" fill="#FFFDF7"/>
      <text x="20" y="23.9" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="3.7" fill="#24356A">INK</text>
      <path d="M13.8 27.6 H26.2" stroke="rgba(255,255,255,.18)" stroke-width=".7"/>
      <path d="M12.8 15.4 V30.4" stroke="rgba(255,255,255,.7)" stroke-width="1.2" stroke-linecap="round"/>
      ${khi(15.4, 15.2, 2, 1.1, 0.5)}
    `,
  },
  {
    id: 'jp_brushpen',
    pack: 'japanese_stationery',
    label: 'Brush pen',
    type: 'object',
    style: 'resin',
    svg: `
      <g transform="rotate(42 20 20)">
        <path ${soft('d="M17.4 34.2 Q18.4 38.4 20 39.4 Q21.6 38.4 22.6 34.2 Z"')} fill="#6B655E"/>
        <path d="M18.5 35 Q19.4 37.6 20 38.5" stroke="rgba(255,255,255,.32)" stroke-width=".8" stroke-linecap="round"/>
        <rect ${soft('x="16.7" y="30.8" width="6.6" height="3.8" rx="1.2"')} fill="#3A3733"/>
        <rect ${soft('x="17.2" y="10.4" width="5.6" height="21.6" rx="2.8"')} fill="url(#jpBamboo)"/>
        <path d="M17.4 17.6 H22.6 M17.4 22.4 H22.6 M17.4 27.2 H22.6" stroke="rgba(120,90,20,.38)" stroke-width=".7"/>
        <path d="M18.2 12.4 V28.8" stroke="rgba(255,255,255,.42)" stroke-width="1" stroke-linecap="round"/>
        <rect ${soft('x="17.2" y="4.6" width="5.6" height="6.4" rx="2.6"')} fill="url(#jpVermilion)"/>
        <circle cx="20" cy="4.4" r="1.5" fill="#8E241E"/>
        <path d="M18.6 5.6 Q20 4.2 21.4 5.6" fill="none" stroke="rgba(255,255,255,.5)" stroke-width=".8"/>
      </g>
    `,
  },
  {
    id: 'jp_origamicrane',
    pack: 'japanese_stationery',
    label: 'Origami crane',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M16.4 20 L4.6 4.6 L8.6 22.6 Z"')} fill="#D9533E"/>
      <path ${soft('d="M23.6 20 L35.4 4.6 L31.4 22.6 Z"')} fill="#B32A1F"/>
      <path ${soft('d="M12.4 23 L3.6 16.4 L2.4 20.6 L10.4 25.4 Z"')} fill="#C0392B"/>
      <path ${soft('d="M3.6 16.4 L1.8 17.8 L2.6 21.2 L5.4 19.6 Z"')} fill="#8E1F16"/>
      <path ${soft('d="M28.6 23.4 L36.6 19.2 L37 22.6 L30.6 26.4 Z"')} fill="#E25A44"/>
      <path ${soft('d="M20 16.6 L29.2 24 L20 34 L10.8 24 Z"')} fill="url(#jpVermilion)"/>
      <path d="M20 16.6 L20 34 L10.8 24 Z" fill="#E25A44" opacity=".42"/>
      <path d="M20 16.6 L20 34 L29.2 24 Z" fill="#A3261C" opacity=".3"/>
      <path d="M20 16.6 L29.2 24 L10.8 24 Z" fill="#D9533E" opacity=".4"/>
      <path d="M20 16.6 V34 M4.6 4.6 L12 21.4 M35.4 4.6 L28 21.4 M10.8 24 L20 28.4 M29.2 24 L20 28.4" stroke="#7E1710" stroke-width=".5" opacity=".5"/>
      <circle cx="10.2" cy="10.6" r=".55" fill="#E4B94F"/>
      <circle cx="8.6" cy="15.2" r=".55" fill="#E4B94F"/>
      <circle cx="29.8" cy="10.6" r=".55" fill="#E4B94F"/>
      <circle cx="31.4" cy="15.2" r=".55" fill="#E4B94F"/>
      <circle cx="16.6" cy="27.4" r=".55" fill="#E4B94F"/>
      <circle cx="23.6" cy="26.6" r=".55" fill="#E4B94F"/>
      <circle cx="15" cy="21.6" r=".55" fill="#E4B94F"/>
      <circle cx="25" cy="21.6" r=".55" fill="#E4B94F"/>
      <circle cx="34.4" cy="20.6" r=".55" fill="#E4B94F"/>
      ${khi(10.4, 8.4, 1.6, .9, 0.24)}
    `,
  },
  {
    id: 'jp_binderclip',
    pack: 'japanese_stationery',
    label: 'Binder clip',
    type: 'object',
    style: 'resin',
    svg: `
      <g transform="rotate(-4 20 22)">
        <path d="M14.4 8.4 V4.8 Q14.4 3.2 16.2 3.2 H23.8 Q25.6 3.2 25.6 4.8 V8.4" fill="none" stroke="url(#jpSteel)" stroke-width="1.7" stroke-linecap="round"/>
        <rect ${soft('x="9" y="12.8" width="22" height="18.8" rx="1.6"')} fill="url(#jpPaper)"/>
        <path d="M10.6 19.4 H29.4 M10.6 23 H29.4 M10.6 26.6 H29.4 M10.6 30.2 H29.4" stroke="rgba(90,70,40,.2)" stroke-width=".7"/>
        <rect ${soft('x="8.6" y="7.6" width="22.8" height="11" rx="3"')} fill="#2C3037"/>
        <path d="M10.6 9 H29.4" stroke="rgba(255,255,255,.16)" stroke-width=".7"/>
        <rect x="12.4" y="16.6" width="15.2" height="1.4" rx=".5" fill="#14171C"/>
        <path d="M13.8 10 Q13.4 15 14.4 19.6" fill="none" stroke="url(#jpSteel)" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M26.2 10 Q26.6 15 25.6 19.6" fill="none" stroke="url(#jpSteel)" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="14.4" cy="19.6" r="1" fill="#B9C2C8"/>
        <circle cx="25.6" cy="19.6" r="1" fill="#B9C2C8"/>
      </g>
      ${khi(12.2, 16.2, 2, 1, 0.3)}
    `,
  },
  {
    id: 'jp_scissors',
    pack: 'japanese_stationery',
    label: 'Scissors',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M13.2 3.2 L17 4.4 L20 19.4 L17.3 20.8 Z"')} fill="url(#jpSteel)"/>
      <path ${soft('d="M26.8 3.2 L23 4.4 L20 19.4 L22.7 20.8 Z"')} fill="url(#jpSteel)"/>
      <path d="M15.4 5.4 L18.2 6.8 L20 17.4" stroke="rgba(255,255,255,.7)" stroke-width=".9" stroke-linecap="round"/>
      <path d="M24.6 5.4 L21.8 6.8 L20 17.4" stroke="rgba(255,255,255,.45)" stroke-width=".7" stroke-linecap="round"/>
      <path ${soft('d="M18.9 20.2 L15.4 25.4 L12.9 23.4 L16.6 18.6 Z"')} fill="url(#jpOrange)"/>
      <path ${soft('d="M21.1 20.2 L24.6 25.4 L27.1 23.4 L23.4 18.6 Z"')} fill="url(#jpOrange)"/>
      <circle cx="13.2" cy="28" r="4" fill="none" stroke="url(#jpOrange)" stroke-width="2.8"/>
      <circle cx="26.8" cy="28" r="4" fill="none" stroke="url(#jpOrange)" stroke-width="2.8"/>
      <circle ${soft('cx="20" cy="20.4" r="2"')} fill="url(#jpSteel)"/>
      <circle cx="20" cy="20.4" r=".8" fill="#3A3733"/>
      ${khi(15.4, 6.4, 1, 2, 0.55)}
    `,
  },
  {
    id: 'jp_sharpener',
    pack: 'japanese_stationery',
    label: 'Pencil sharpener',
    type: 'object',
    style: 'resin',
    svg: `
      <g transform="rotate(-6 23 22)">
        <path ${soft('d="M5.4 21.2 L14.6 21.2 L16 22.6 L14.6 26.8 L5.4 26.8 L2.4 24 Z"')} fill="url(#jpWood)"/>
        <path ${soft('d="M5.2 22.8 L2.4 24 L5.4 25.4 Z"')} fill="#3A3733"/>
        <rect ${soft('x="13.8" y="20.3" width="8" height="7.4" rx="1"')} fill="url(#jpBamboo)"/>
        <rect x="13.8" y="22.7" width="8" height="2.2" fill="#F2C94C" opacity=".75"/>
        <path ${soft('d="M20.4 15.8 L18 7.2 L22.4 10.2 Z"')} fill="url(#jpBamboo)"/>
        <path ${soft('d="M23.2 15.6 L24.8 6.4 L27.4 11 Z"')} fill="url(#jpBamboo)"/>
        <path ${soft('d="M25.8 15.8 L29.4 8 L30.8 13.4 Z"')} fill="url(#jpBamboo)"/>
        <path d="M20.2 15.4 L20 8.6 M24 15 L25 8.2 M27 15 L29 10.2" stroke="rgba(120,90,20,.4)" stroke-width=".6"/>
        <rect ${soft('x="19" y="14.8" width="16.4" height="15.2" rx="2.6"')} fill="url(#scBlue)"/>
        <rect ${soft('x="21.4" y="17.4" width="11.6" height="10.4" rx="1.6"')} fill="url(#jpSteel)"/>
        <circle cx="27.6" cy="27.2" r="1.1" fill="#3A3733"/>
        <rect x="21.4" y="20.6" width="4.6" height="2.6" rx=".7" fill="#2C3037"/>
        <circle cx="24.4" cy="21.9" r=".9" fill="#3A3733"/>
        <path d="M21.4 19.4 H33" stroke="rgba(255,255,255,.35)" stroke-width=".7"/>
        ${khi(22, 16.4, 2.2, 1.2, 0.45)}
      </g>
    `,
  },
  {
    id: 'jp_notebook',
    pack: 'japanese_stationery',
    label: 'Ring notebook',
    type: 'object',
    style: 'resin',
    svg: `
      <g transform="rotate(-5 20 21)">
        <rect ${soft('x="9.2" y="9.6" width="24" height="24.4" rx="2"')} fill="url(#jpCream)"/>
        <rect ${soft('x="11.6" y="8" width="21.6" height="24" rx="2"')} fill="url(#scNavy)"/>
        <path d="M13 12 H31 M13 15 H31 M13 18 H31 M13 21 H31 M13 24 H31 M13 27 H31 M13 30 H31" stroke="rgba(255,255,255,.10)" stroke-width=".5"/>
        <rect x="26" y="8" width="2.2" height="24" fill="url(#jpVermilion)"/>
        <rect ${soft('x="13.2" y="11.6" width="10" height="6.6" rx="1"')} fill="#FFFDF7"/>
        <path d="M15 14 H21 M15 16.2 H19" stroke="#B9B3A4" stroke-width=".7"/>
        <path d="M9.4 10.8 Q5.6 11.8 9.4 14 M9.4 14.8 Q5.6 15.8 9.4 18 M9.4 18.8 Q5.6 19.8 9.4 22 M9.4 22.8 Q5.6 23.8 9.4 26 M9.4 26.8 Q5.6 27.8 9.4 30" fill="none" stroke="url(#jpSteel)" stroke-width="1.2" stroke-linecap="round"/>
        ${khi(13.6, 10.4, 2, 1.1, 0.4)}
      </g>
    `,
  },
  // Kept for the shop's collection tile: the pack page itself lists the ten
  // desk pieces above, so this is not part of the pack_art rows.
  {
    id: 'jp_torii',
    pack: 'japanese_stationery',
    label: 'Torii gate',
    style: 'resin',
    svg: `
      <path ${soft('d="M6 11 H34 L32 15 H8 Z"')} fill="url(#jpVermilion)"/>
      <rect ${soft('x="9" y="15" width="3.5" height="20"')} fill="url(#jpVermilion)"/>
      <rect ${soft('x="27.5" y="15" width="3.5" height="20"')} fill="url(#jpVermilion)"/>
      <rect ${soft('x="8" y="19" width="24" height="2.6"')} fill="url(#jpVermilion)"/>
      <path d="M10 17 V33 M30 17 V33" stroke="rgba(255,255,255,.25)" stroke-width=".8"/>
      ${khi(11, 12.6, 3, 1.2, 0.4)}
    `,
  },

  // --- Travel --------------------------------------------------------------
  {
    id: 'in_chai',
    pack: 'travel_in',
    label: 'Masala chai',
    svg: `
      <path ${o('d="M11 14 H27 L25 32 H13 Z"')} fill="#D9A76B"/>
      <path ${o('d="M27 17 q6 1 0 8"')} fill="none" stroke-linecap="round"/>
      <path ${o('d="M13 14 q7 -4 14 0"')} fill="none" stroke-linecap="round"/>
    `,
  },
  {
    id: 'jp_sushi',
    pack: 'travel_jp',
    label: 'Sushi',
    svg: `
      <rect ${o('x="8" y="18" width="24" height="9" rx="4"')} fill="#F7F3EA"/>
      <path ${o('d="M8 20 q12 -9 24 0 q-12 4 -24 0 Z"')} fill="#E4572E"/>
    `,
  },
  // --- Star chart (Family) -----------------------------------------------
  {
    id: 'sc_rewardjar',
    pack: 'star_chart',
    label: 'Reward jar',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="8" y="7" width="24" height="5.5" rx="2"')} fill="url(#scSteel)"/>
      <rect ${soft('x="9.5" y="11.5" width="21" height="23" rx="5"')} fill="url(#scGlass)"/>
      <rect x="10.5" y="14.5" width="19" height="10" rx="2" fill="#FFFDF7"/>
      <text x="20" y="21.5" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="4.2" fill="#1E5E9E">REWARD</text>
      <circle cx="14.8" cy="27" r="2.2" fill="#F2B134"/>
      <circle cx="19.6" cy="28.4" r="2.5" fill="#D9564A"/>
      <circle cx="24.8" cy="27" r="2.1" fill="#3B8FD6"/>
      <circle cx="17" cy="31.2" r="2" fill="#2A9D8F"/>
      <circle cx="22.9" cy="31.4" r="2.2" fill="#8E6FD0"/>
      ${khi(13, 15.5, 2.6, 5.2, 0.55)}
    `,
  },
  {
    id: 'sc_firstplace',
    pack: 'star_chart',
    label: 'First place',
    type: 'badge',
    style: 'resin',
    svg: `
      <path ${soft('d="M14 30 L10 38 L16 36 L18 30 Z"')} fill="url(#scRed)"/>
      <path ${soft('d="M26 30 L30 38 L24 36 L22 30 Z"')} fill="url(#scBlue)"/>
      ${burst(20, 19, 12, 17.5, 14, 'url(#scBlue)')}
      <circle ${soft('cx="20" cy="19" r="12"')} fill="#EAF4FF"/>
      <text x="20" y="24.2" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="9" fill="#1E5E9E">1st</text>
      ${khi(14, 11, 4, 2.2, 0.7)}
    `,
  },
  {
    id: 'sc_welldone',
    pack: 'star_chart',
    label: 'Well done',
    type: 'badge',
    style: 'resin',
    svg: `
      <circle ${soft('cx="20" cy="20" r="16.5"')} fill="url(#scWhite)"/>
      <circle ${soft('cx="20" cy="20" r="12.2"')} fill="url(#scBlueDeep)"/>
      <text x="20" y="18.6" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="5.4" fill="#fff">WELL</text>
      <text x="20" y="24.9" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="5.4" fill="#fff">DONE</text>
      ${khi(13, 11.5, 4, 2, 0.65)}
    `,
  },
  {
    id: 'sc_smiley',
    pack: 'star_chart',
    label: 'Smiley',
    type: 'object',
    style: 'resin',
    svg: `
      <circle ${soft('cx="20" cy="20" r="16.5"')} fill="url(#scYellowRadial)"/>
      <ellipse cx="14.6" cy="17" rx="1.6" ry="2.2" fill="#3E362E"/>
      <ellipse cx="25.4" cy="17" rx="1.6" ry="2.2" fill="#3E362E"/>
      <path d="M13 23.5 Q20 30 27 23.5" fill="none" stroke="#3E362E" stroke-width="1.7" stroke-linecap="round"/>
      <circle cx="11.5" cy="22" r="2.4" fill="#E88AA0" opacity=".35"/>
      <circle cx="28.5" cy="22" r="2.4" fill="#E88AA0" opacity=".35"/>
      ${khi(13, 11.5, 4.2, 2.2, 0.7)}
    `,
  },
  {
    id: 'sc_medal',
    pack: 'star_chart',
    label: 'Medal',
    type: 'badge',
    style: 'resin',
    svg: `
      ${strap(16.2, 18.4, 9.6, 3.2, 2.8, [
        [0.4, 'url(#scRibbonBlue)'],
        [0.13, '#F8FBFF'],
        [0.11, '#C23A32'],
        [0.12, '#F8FBFF'],
        [0.24, 'url(#scRibbonNavy)'],
      ])}
      ${strap(23.8, 18.4, 30.4, 3.2, 2.8, [
        [0.24, 'url(#scRibbonNavy)'],
        [0.12, '#F8FBFF'],
        [0.11, '#C23A32'],
        [0.13, '#F8FBFF'],
        [0.4, 'url(#scRibbonBlue)'],
      ])}
      <circle ${soft('cx="20" cy="24.6" r="11.7"')} fill="url(#scCoinRim)"/>
      <circle cx="20" cy="24.6" r="10.9" fill="none" stroke="rgba(120,72,4,.3)" stroke-width=".55"/>
      ${Array.from({ length: 40 }, (_, i) => {
        const a = (i / 40) * Math.PI * 2;
        return `<circle cx="${(20 + Math.cos(a) * 11.15).toFixed(2)}" cy="${(24.6 + Math.sin(a) * 11.15).toFixed(2)}" r=".26" fill="#FFEDAE" opacity=".6"/>`;
      }).join('')}
      <circle ${soft('cx="20" cy="24.75" r="10"')} fill="url(#scCoinField)"/>
      <circle cx="20" cy="24.75" r="10" fill="none" stroke="rgba(120,72,4,.4)" stroke-width=".65"/>
      ${khi(15, 20.5, 3.7, 1.7, 0.5)}
      ${khi(17.2, 22.7, 1.0, 0.6, 0.5)}
      ${star5(20.2, 25.75, 5.75, 2.7, 'rgba(112,70,4,.45)')}
      ${star5(20, 25.35, 5.6, 2.65, 'url(#scCoinStar)', false)}
      ${khi(17.5, 23.3, 1.5, 0.8, 0.5)}
      <path d="M9.4 20.4 A11.7 11.7 0 0 1 15.1 14.3" fill="none" stroke="#FFFDE2" stroke-width="1" opacity=".55" stroke-linecap="round"/>
      <path d="M9.2 29.1 A11.7 11.7 0 0 0 30.8 29.1" fill="none" stroke="rgba(110,66,4,.28)" stroke-width=".9" stroke-linecap="round"/>
    `,
  },
  {
    id: 'sc_choretimer',
    pack: 'star_chart',
    label: 'Chore timer',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="9" y="7" width="22" height="27" rx="4"')} fill="url(#scGold)"/>
      <rect x="12" y="10" width="16" height="20" rx="2" fill="#FFFDF7"/>
      <path ${soft('d="M16 13 H24 L21 19 L24 26 H16 L19 19 Z"')} fill="url(#scBlueDeep)"/>
      <path d="M16 13 H24 L21 19 Z" fill="#F2B134"/>
      <circle cx="15" cy="5.8" r="1.5" fill="url(#scSteel)"/>
      <circle cx="25" cy="5.8" r="1.5" fill="url(#scSteel)"/>
      ${khi(13, 11, 3, 1.4, 0.55)}
    `,
  },
  {
    id: 'sc_superhelper',
    pack: 'star_chart',
    label: 'Super helper',
    type: 'badge',
    style: 'resin',
    svg: `
      ${burst(20, 20, 16, 17.5, 13, 'url(#scPurple)')}
      <text x="20" y="18.2" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="4.8" fill="#fff">SUPER</text>
      <text x="20" y="22.8" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="4.6" fill="#fff">HELPER</text>
      ${khi(13, 12, 3.6, 1.8, 0.55)}
    `,
  },
  {
    id: 'sc_goldstar',
    pack: 'star_chart',
    label: 'Gold star',
    type: 'badge',
    style: 'resin',
    svg: `
      ${star5(20, 20, 17, 8, 'url(#scGoldRadial)')}
      ${star5(20, 19, 9, 3.8, 'rgba(255,255,255,.22)')}
      ${khi(15, 12.5, 4.2, 2.2, 0.7)}
    `,
  },
  {
    id: 'sc_crown',
    pack: 'star_chart',
    label: 'Crown',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M10.8 25.0 L10.9 15.6 Q11.2 13.8 12.0 13.6 Q13.4 13.2 14.2 13.8 Q15.0 14.2 15.8 12.8 Q16.6 11.4 17.4 12.4 Q18.6 13.2 20 13.2 Q21.4 13.2 22.6 12.4 Q23.4 11.4 24.2 12.8 Q25.0 14.2 25.8 13.8 Q26.6 13.2 28.0 13.6 Q28.8 13.8 29.1 15.6 L29.2 25.0 Z"')} fill="url(#scVelvet)"/>
      <path d="M24.0 13.6 Q26.6 14.2 28.2 16.8 L29.1 24.8 L25.6 24.8 L25.0 17.4 Q24.8 14.8 24.0 13.6 Z" fill="rgba(66,38,116,.32)"/>
      <path d="M12.2 14.0 Q11.4 14.2 11.1 15.4" fill="none" stroke="#E6DBFF" stroke-width=".8" opacity=".55" stroke-linecap="round"/>
      <path ${soft('d="M6.6 25.2 L6.8 17.4 L6.9 11.8 L8.3 11.8 L11.8 16.8 L14.8 9.6 L16.4 9.6 L17.6 14.4 L19.4 6.9 L20.6 6.9 L22.4 14.4 L23.6 9.6 L25.2 9.6 L28.2 16.8 L31.7 11.8 L33.1 11.8 L33.2 17.4 L33.4 25.2 Z"')} fill="url(#scCrownGold)"/>
      <path d="M6.6 25.2 L6.8 17.4 L6.9 11.8 L8.3 11.8 L11.8 16.8 Z" fill="#FFFCDF" opacity=".22"/>
      <path d="M14.8 9.6 L11.8 16.8 L16.2 16.4 Z" fill="#FFFBD6" opacity=".3"/>
      <path d="M19.4 6.9 L17.6 14.4 L20 14.8 Z" fill="#FFFCE4" opacity=".34"/>
      <path d="M25.2 9.6 L28.2 16.8 L23.8 16.4 Z" fill="rgba(140,88,6,.22)"/>
      <path d="M31.7 11.8 L33.1 11.8 L33.2 17.4 L33.4 25.2 L28.2 16.8 Z" fill="rgba(140,88,6,.2)"/>
      <path d="M20.6 6.9 L22.4 14.4 L20 14.8 Z" fill="rgba(150,95,8,.24)"/>
      <path d="M6.6 25.2 L6.8 17.4 L6.9 11.8 L8.3 11.8 L11.8 16.8 L14.8 9.6 L16.4 9.6 L17.6 14.4 L19.4 6.9 L20.6 6.9 L22.4 14.4 L23.6 9.6 L25.2 9.6 L28.2 16.8 L31.7 11.8 L33.1 11.8 L33.2 17.4 L33.4 25.2 Z" fill="url(#scSheen)" opacity=".22"/>
      <rect x="7.2" y="13.5" width="25.6" height="11.7" fill="url(#scCrownShade)"/>
      <path d="M8.3 11.8 L11.8 16.8" fill="none" stroke="#FFF9CE" stroke-width=".5" opacity=".45" stroke-linecap="round"/>
      <path d="M14.8 9.6 L17.6 14.4" fill="none" stroke="#FFF9CE" stroke-width=".5" opacity=".4" stroke-linecap="round"/>
      <path d="M16.4 9.6 L17.6 14.4 M20.6 6.9 L22.4 14.4 M25.2 9.6 L28.2 16.8" fill="none" stroke="rgba(120,70,4,.3)" stroke-width=".45" stroke-linecap="round" opacity=".8"/>
      ${sparkle(10.5, 21.6, 1.6, 'rgba(128,82,4,.26)')}
      ${sparkle(10.5, 21.4, 1.4, '#FFEDAA')}
      ${sparkle(20, 20.5, 1.9, 'rgba(128,82,4,.26)')}
      ${sparkle(20, 20.3, 1.7, '#FFEFB4')}
      ${sparkle(28.4, 21.7, 1.5, 'rgba(128,82,4,.26)')}
      ${sparkle(28.4, 21.5, 1.3, '#FFEDAA')}
      <rect ${soft('x="6.6" y="25.0" width="26.8" height="4.4" rx="1"')} fill="url(#scCrownBand)"/>
      <path d="M7.9 25.4 H32.1" stroke="#FFF6BE" stroke-width=".6" opacity=".85"/>
      <path d="M7.4 29.0 H32.6" stroke="rgba(120,70,4,.45)" stroke-width=".5"/>
      ${[
        [9.0, 0.85, 'url(#scGreen)'],
        [16.2, 0.85, 'url(#scGreen)'],
        [23.8, 0.85, 'url(#scGreen)'],
        [31.0, 0.85, 'url(#scGreen)'],
      ]
        .map(
          ([cx, r, fill]) => `
        <circle ${soft(`cx="${cx}" cy="27.2" r="${r}"`)} fill="${fill}"/>
        <circle cx="${cx - 0.22}" cy="26.9" r="${(r * 0.3).toFixed(2)}" fill="#fff" opacity=".8"/>`,
        )
        .join('')}
      <circle ${soft('cx="12.6" cy="27.2" r="1.7"')} fill="url(#scBlue)"/>
      <circle cx="12.05" cy="26.6" r=".62" fill="#fff" opacity=".7"/>
      <circle ${soft('cx="27.4" cy="27.2" r="1.7"')} fill="url(#scBlue)"/>
      <circle cx="26.85" cy="26.6" r=".62" fill="#fff" opacity=".7"/>
      <path ${soft('d="M20 25.2 C21.5 26.4 22.2 27.2 22.2 28.05 A2.2 2.2 0 0 1 17.8 28.05 C17.8 27.2 18.5 26.4 20 25.2 Z"')} fill="url(#scRed)"/>
      <ellipse cx="19.4" cy="27.2" rx=".5" ry=".65" fill="#fff" opacity=".65"/>
      <circle ${soft('cx="15.6" cy="8.4" r="2.05"')} fill="url(#scPearl)"/>
      <circle ${soft('cx="24.4" cy="8.4" r="2.05"')} fill="url(#scPearl)"/>
      <circle ${soft('cx="7.6" cy="10.6" r="1.9"')} fill="url(#scPearl)"/>
      <circle ${soft('cx="32.4" cy="10.6" r="1.9"')} fill="url(#scPearl)"/>
      ${khi(14.85, 7.6, 0.9, 0.55, 0.9)}
      ${khi(23.65, 7.6, 0.9, 0.55, 0.9)}
      ${khi(6.95, 9.9, 0.8, 0.48, 0.9)}
      ${khi(31.75, 9.9, 0.8, 0.48, 0.9)}
      <ellipse cx="20" cy="7.3" rx="2.4" ry=".85" fill="rgba(120,80,8,.3)"/>
      <circle ${soft('cx="20" cy="4.8" r="2.5"')} fill="url(#scBallGold)"/>
      ${khi(19.0, 3.8, 1.05, 0.65, 0.9)}
      <rect ${soft('x="5.9" y="28.8" width="28.2" height="7" rx="1.7"')} fill="url(#scFur)"/>
      <rect x="7.5" y="29.8" width="25" height="1.7" rx=".85" fill="#FFFFFF" opacity=".55"/>
      <rect x="7.3" y="34.9" width="25.4" height=".9" rx=".45" fill="rgba(140,126,100,.3)"/>
      ${[9.4, 13.1, 16.8, 20.5, 24.2, 27.9, 31.6]
        .map(
          (x) =>
            `<path d="M${x} 30.7 V32.4" stroke="#34364A" stroke-width=".55" stroke-linecap="round" opacity=".9"/>`,
        )
        .join('')}
    `,
  },
  {
    id: 'sc_plusone',
    pack: 'star_chart',
    label: '+1',
    type: 'badge',
    style: 'resin',
    svg: `
      <rect ${soft('x="5" y="11" width="30" height="20" rx="6"')} fill="url(#scGreen)"/>
      <rect x="6.5" y="12.5" width="27" height="6" rx="3" fill="#fff" opacity=".25"/>
      <text x="20" y="26" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="11" fill="#fff">+1</text>
      ${khi(10, 15, 3.5, 1.6, 0.55)}
    `,
  },

  // --- Cute originals ------------------------------------------------------
  {
    id: 'cu_mochi',
    pack: 'cute',
    label: 'Mochi the cat',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <path ${soft('d="M11.8 13.2 L10.2 2.6 L19.6 9 Z"')} fill="url(#cuCream)"/>
      <path ${soft('d="M28.2 13.2 L29.8 2.6 L20.4 9 Z"')} fill="url(#cuCream)"/>
      <path d="M13 10.8 L12.2 5.4 L17.2 9 Z" fill="#F6BFCB"/>
      <path d="M27 10.8 L27.8 5.4 L22.8 9 Z" fill="#F6BFCB"/>
      <path ${soft('d="M8.6 17.4 C8.6 10.6 13.2 7.4 20 7.4 C26.8 7.4 31.4 10.6 31.4 17.4 L31.4 25.4 C31.4 30.8 26.6 33.6 20 33.6 C13.4 33.6 8.6 30.8 8.6 25.4 Z"')} fill="url(#cuCream)"/>
      <ellipse cx="12.4" cy="24.6" rx="3.2" ry="2" fill="#F8C8D2" opacity=".55"/>
      <ellipse cx="27.6" cy="24.6" rx="3.2" ry="2" fill="#F8C8D2" opacity=".55"/>
      <path d="M14.4 20.4 q2.2 2.1 4.4 0 M21.2 20.4 q2.2 2.1 4.4 0" fill="none" stroke="#6B4A55" stroke-width="1.15" stroke-linecap="round"/>
      <path ${soft('d="M18.9 22.6 H21.1 L20 24.1 Z"')} fill="#E8899F"/>
      <path d="M20 24.1 v1.2 M20 25.3 q-1.7 1.5 -3.2 0 M20 25.3 q1.7 1.5 3.2 0" fill="none" stroke="#6B4A55" stroke-width=".95" stroke-linecap="round"/>
      <rect ${soft('x="12.4" y="29.8" width="15.2" height="3.2" rx="1.6"')} fill="url(#cuPink)"/>
      <path d="M16 30.2 v2.4 M20 30.2 v2.4 M24 30.2 v2.4" stroke="#FFF2F6" stroke-width=".9" opacity=".7"/>
      <circle ${soft('cx="20" cy="34.8" r="1.9"')} fill="url(#scGold)"/>
      <path d="M20 33.8 v.6" stroke="#8E6A10" stroke-width=".8" stroke-linecap="round"/>
      ${khi(14, 11.8, 3, 1.6, 0.75)}
    `,
  },
  {
    id: 'cu_toast',
    pack: 'cute',
    label: 'Squishy cat bread',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <path ${soft('d="M13.2 12 L14 5.2 L18.6 9.2 Z"')} fill="url(#cuToast)"/>
      <path ${soft('d="M26.8 12 L26 5.2 L21.4 9.2 Z"')} fill="url(#cuToast)"/>
      <path ${soft('d="M9.4 16 Q9.4 9.2 15 9.2 H25 Q30.6 9.2 30.6 16 V29.2 Q30.6 34 25.4 34 H14.6 Q9.4 34 9.4 29.2 Z"')} fill="url(#cuToast)"/>
      <path ${soft('d="M12 17.2 Q12 12.6 16 12.6 H24 Q28 12.6 28 17.2 V27.6 Q28 31.4 24.4 31.4 H15.6 Q12 31.4 12 27.6 Z"')} fill="url(#cuCream)"/>
      <path d="M15.4 15.4 L15.9 12 L18.4 14.4 Z" fill="#F6BFCB"/>
      <path d="M24.6 15.4 L24.1 12 L21.6 14.4 Z" fill="#F6BFCB"/>
      <ellipse cx="14.6" cy="24.8" rx="2.6" ry="1.7" fill="#F8C8D2" opacity=".6"/>
      <ellipse cx="25.4" cy="24.8" rx="2.6" ry="1.7" fill="#F8C8D2" opacity=".6"/>
      <path d="M16.4 20.4 q1.9 1.9 3.8 0 M19.8 20.4 q1.9 1.9 3.8 0" fill="none" stroke="#6B4A55" stroke-width="1.05" stroke-linecap="round"/>
      <path ${soft('d="M19 22.5 H21 L20 23.9 Z"')} fill="#E8899F"/>
      <path d="M20 23.9 v1 M20 24.9 q-1.5 1.4 -2.9 0 M20 24.9 q1.5 1.4 2.9 0" fill="none" stroke="#6B4A55" stroke-width=".9" stroke-linecap="round"/>
      ${khi(14.6, 15.4, 2.6, 1.5, 0.6)}
    `,
  },
  {
    id: 'cu_strawberry',
    pack: 'cute',
    label: 'Strawberry',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <path ${soft('d="M20 9.6 C27.4 9.6 32.6 15 31.6 21.4 C30.6 27.8 25.4 34.2 20 34.2 C14.6 34.2 9.4 27.8 8.4 21.4 C7.4 15 12.6 9.6 20 9.6 Z"')} fill="url(#cuStrawberry)"/>
      <path ${soft('d="M20 11 C17.5 8.2 13.8 7 11 8.6 C13 10.4 15 11.4 17.4 11.8 C15.4 13 14.2 14.4 13.6 16.4 C16.6 15.4 18.6 13.6 20 11.6 C21.4 13.6 23.4 15.4 26.4 16.4 C25.8 14.4 24.6 13 22.6 11.8 C25 11.4 27 10.4 29 8.6 C26.2 7 22.5 8.2 20 11 Z"')} fill="url(#scGreen)"/>
      <path ${soft('d="M19.4 10.4 Q19 6.6 21 5 Q21.6 7.4 20.6 10.6 Z"')} fill="#3E7A45"/>
      <ellipse cx="14" cy="17" rx="1" ry="1.5" fill="#FFE7C4" opacity=".9" transform="rotate(-18 14 17)"/>
      <ellipse cx="20" cy="15.6" rx="1" ry="1.5" fill="#FFE7C4" opacity=".9"/>
      <ellipse cx="26" cy="17" rx="1" ry="1.5" fill="#FFE7C4" opacity=".9" transform="rotate(18 26 17)"/>
      <ellipse cx="12.6" cy="22.6" rx="1" ry="1.5" fill="#FFE7C4" opacity=".9" transform="rotate(-24 12.6 22.6)"/>
      <ellipse cx="27.4" cy="22.6" rx="1" ry="1.5" fill="#FFE7C4" opacity=".9" transform="rotate(24 27.4 22.6)"/>
      <ellipse cx="17" cy="25" rx="1" ry="1.5" fill="#FFE7C4" opacity=".9" transform="rotate(-14 17 25)"/>
      <ellipse cx="23" cy="25" rx="1" ry="1.5" fill="#FFE7C4" opacity=".9" transform="rotate(14 23 25)"/>
      <ellipse cx="20" cy="30.4" rx="1" ry="1.5" fill="#FFE7C4" opacity=".9"/>
      <path d="M15.6 20.4 q2 1.9 4 0 M20.4 20.4 q2 1.9 4 0" fill="none" stroke="#6B2A2A" stroke-width="1.05" stroke-linecap="round"/>
      <path ${soft('d="M19 22.5 q1 1 2 0"')} fill="#6B2A2A"/>
      <ellipse cx="13.4" cy="23.2" rx="2.4" ry="1.6" fill="#F2A0A0" opacity=".55"/>
      <ellipse cx="26.6" cy="23.2" rx="2.4" ry="1.6" fill="#F2A0A0" opacity=".55"/>
      ${khi(13, 14.6, 3, 2, 0.45)}
    `,
  },
  {
    id: 'cu_sunglasses',
    pack: 'cute',
    label: 'Heart sunglasses',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <path d="M7.2 16.6 L4.6 13.8 M32.8 16.6 L35.4 13.8" fill="none" stroke="#B95670" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M18.8 19.2 q1.2 1.7 2.4 0" fill="none" stroke="#B95670" stroke-width="1.4" stroke-linecap="round"/>
      <g transform="translate(13.2 20.4) scale(.716) translate(-10 -9.4)">
        <path ${soft('d="M10 18.4 C4 13.6 1.2 10.7 1.2 7.7 C1.2 5 3.4 3.4 5.6 3.4 C7.4 3.4 9.2 4.8 10 6.2 C10.8 4.8 12.6 3.4 14.4 3.4 C16.6 3.4 18.8 5 18.8 7.7 C18.8 10.7 16 13.6 10 18.4 Z"')} fill="url(#cuPinkDeep)"/>
        <path d="M10 16.4 C5.4 12.6 3.4 10.4 3.4 8.2 C3.4 6.4 4.8 5.4 6.2 5.4 C7.5 5.4 8.9 6.6 10 8.4 C11.1 6.6 12.5 5.4 13.8 5.4 C15.2 5.4 16.6 6.4 16.6 8.2 C16.6 10.4 14.6 12.6 10 16.4 Z" fill="#F7C3D0" opacity=".9"/>
        <path d="M5.2 8.6 q1.6 -2.4 3.8 -2.2" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>
      </g>
      <g transform="translate(26.8 20.4) scale(.716) translate(-10 -9.4)">
        <path ${soft('d="M10 18.4 C4 13.6 1.2 10.7 1.2 7.7 C1.2 5 3.4 3.4 5.6 3.4 C7.4 3.4 9.2 4.8 10 6.2 C10.8 4.8 12.6 3.4 14.4 3.4 C16.6 3.4 18.8 5 18.8 7.7 C18.8 10.7 16 13.6 10 18.4 Z"')} fill="url(#cuPinkDeep)"/>
        <path d="M10 16.4 C5.4 12.6 3.4 10.4 3.4 8.2 C3.4 6.4 4.8 5.4 6.2 5.4 C7.5 5.4 8.9 6.6 10 8.4 C11.1 6.6 12.5 5.4 13.8 5.4 C15.2 5.4 16.6 6.4 16.6 8.2 C16.6 10.4 14.6 12.6 10 16.4 Z" fill="#F7C3D0" opacity=".9"/>
        <path d="M5.2 8.6 q1.6 -2.4 3.8 -2.2" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>
      </g>
      ${sparkle(25.8, 9.6, 2.4, '#F2C443')}
      ${sparkle(32.2, 13.6, 1.6, '#EFA3B4')}
      ${sparkle(29, 7.4, 1.2, '#EFA3B4')}
      ${khi(10.4, 16.6, 2.2, 1.2, 0.55)}
    `,
  },
  {
    id: 'cu_bow',
    pack: 'cute',
    label: 'Satin bow',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <path ${soft('d="M19.2 21.8 C16.4 26 14.6 29.6 13.4 33.4 L17 31.8 L18.6 34.2 C19.2 30 19.8 25.8 20.2 22.4 Z"')} fill="url(#cuPinkDeep)"/>
      <path ${soft('d="M20.8 21.8 C23.6 26 25.4 29.6 26.6 33.4 L23 31.8 L21.4 34.2 C20.8 30 20.2 25.8 19.8 22.4 Z"')} fill="url(#cuPinkDeep)"/>
      <path ${soft('d="M19.4 21 C14.8 14.4 8.6 14.6 7.4 18.4 C6.2 22.4 11.4 25.2 19.4 21 Z"')} fill="url(#cuPink)"/>
      <path ${soft('d="M20.6 21 C25.2 14.4 31.4 14.6 32.6 18.4 C33.8 22.4 28.6 25.2 20.6 21 Z"')} fill="url(#cuPink)"/>
      <path d="M10.4 18.6 C12 16.6 15.4 16.6 18 20.2" fill="none" stroke="#D0879C" stroke-width="1" stroke-linecap="round" opacity=".8"/>
      <path d="M29.6 18.6 C28 16.6 24.6 16.6 22 20.2" fill="none" stroke="#D0879C" stroke-width="1" stroke-linecap="round" opacity=".8"/>
      <rect ${soft('x="17.4" y="18.6" width="5.2" height="4.8" rx="2.2"')} fill="url(#cuPinkDeep)"/>
      ${khi(13.4, 18.4, 3, 1.4, 0.55)}
      ${khi(28.4, 18, 2.4, 1.2, 0.4)}
    `,
  },
  {
    id: 'cu_bunny',
    pack: 'cute',
    label: 'Bunny plush',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <path ${soft('d="M14.6 12.6 C12.6 6 13.2 3.4 15.4 3.4 C17.6 3.4 18.6 6.6 18.4 12 Z"')} fill="url(#cuCream)"/>
      <path ${soft('d="M21.6 12 C21.4 6.6 22.4 3.4 24.6 3.4 C26.8 3.4 27.4 6 25.4 12.6 Z"')} fill="url(#cuCream)"/>
      <path d="M15.6 11.2 C14.8 7 15 5.4 15.6 5.2 C16.4 5.2 17 7 17.4 10.8 Z" fill="#F6BFCB"/>
      <path d="M24.4 11.2 C25.2 7 25 5.4 24.4 5.2 C23.6 5.2 23 7 22.6 10.8 Z" fill="#F6BFCB"/>
      <ellipse ${soft('cx="20" cy="28.2" rx="9.6" ry="7.8"')} fill="url(#cuCream)"/>
      <ellipse cx="20" cy="29.6" rx="5.4" ry="4.4" fill="#FBEFF2"/>
      <ellipse ${soft('cx="13.6" cy="25" rx="2.4" ry="3.4"')} fill="url(#cuCream)" transform="rotate(18 13.6 25)"/>
      <ellipse ${soft('cx="26.4" cy="25" rx="2.4" ry="3.4"')} fill="url(#cuCream)" transform="rotate(-18 26.4 25)"/>
      <ellipse ${soft('cx="15" cy="33.2" rx="3.4" ry="2.3"')} fill="url(#cuCream)"/>
      <ellipse ${soft('cx="25" cy="33.2" rx="3.4" ry="2.3"')} fill="url(#cuCream)"/>
      <ellipse cx="15" cy="33.2" rx="1.7" ry="1.1" fill="#F6BFCB"/>
      <ellipse cx="25" cy="33.2" rx="1.7" ry="1.1" fill="#F6BFCB"/>
      <ellipse ${soft('cx="20" cy="16.6" rx="8" ry="7.2"')} fill="url(#cuCream)"/>
      <ellipse cx="13.2" cy="20.4" rx="2.6" ry="1.8" fill="#F8C8D2" opacity=".6"/>
      <ellipse cx="26.8" cy="20.4" rx="2.6" ry="1.8" fill="#F8C8D2" opacity=".6"/>
      <path d="M15 17.4 q2 1.9 3.9 0 M21.1 17.4 q2 1.9 3.9 0" fill="none" stroke="#6B4A55" stroke-width="1.05" stroke-linecap="round"/>
      <path ${soft('d="M19.1 19.8 H20.9 L20 21.1 Z"')} fill="#E8899F"/>
      <path d="M20 21.1 v.9 M20 22 q-1.5 1.3 -2.8 0 M20 22 q1.5 1.3 2.8 0" fill="none" stroke="#6B4A55" stroke-width=".85" stroke-linecap="round"/>
      ${khi(16.4, 11.4, 1.6, 2.8, 0.5)}
      ${khi(15.2, 27.6, 2.4, 1.4, 0.4)}
    `,
  },
  {
    id: 'cu_mic',
    pack: 'cute',
    label: 'Sparkle mic',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <g transform="rotate(-8 20 20)">
        <defs>
          <clipPath id="cuMicHead"><ellipse cx="20" cy="10.6" rx="6.6" ry="7"/></clipPath>
        </defs>
        <path ${soft('d="M15.7 18.6 C15.7 17.8 24.3 17.8 24.3 18.6 L22.7 35 C22.6 36.4 21.4 37.2 20 37.2 C18.6 37.2 17.4 36.4 17.3 35 Z"')} fill="url(#cuPink)"/>
        <path d="M16.4 25 H23.6" stroke="#C4708A" stroke-width=".7" opacity=".55"/>
        <rect ${soft('x="17.4" y="35.4" width="5.2" height="2.4" rx="1.2"')} fill="url(#scGold)"/>
        <rect x="18" y="21" width="4" height="1.6" rx=".8" fill="#FFF2F6" opacity=".65"/>
        <rect ${soft('x="14.6" y="16.4" width="10.8" height="2.6" rx="1.3"')} fill="url(#scGold)"/>
        <ellipse ${soft('cx="20" cy="10.6" rx="6.6" ry="7"')} fill="url(#scSteel)"/>
        <g clip-path="url(#cuMicHead)">
          <path d="M13.6 5.4 H26.4 M13.6 8.2 H26.4 M13.6 11 H26.4 M13.6 13.8 H26.4" stroke="rgba(70,80,90,.38)" stroke-width=".55"/>
          <path d="M16.6 3.4 V17.8 M20 3.4 V17.8 M23.4 3.4 V17.8" stroke="rgba(70,80,90,.28)" stroke-width=".55"/>
          <path d="M14.4 7.8 Q20 11 25.6 7.8" fill="none" stroke="rgba(255,255,255,.35)" stroke-width=".6"/>
        </g>
        <ellipse cx="20" cy="10.6" rx="6.6" ry="7" fill="none" stroke="rgba(50,55,60,.35)" stroke-width=".7"/>
        <path d="M14.8 15.2 Q20 17.6 25.2 15.2" fill="none" stroke="rgba(40,40,45,.3)" stroke-width=".8"/>
        ${khi(15.6, 7.2, 2.8, 2, 0.85)}
      </g>
      ${sparkle(33, 6.4, 2.2, '#F2C443')}
      ${sparkle(33.4, 15.4, 1.4, '#EFA3B4')}
      ${sparkle(7.4, 9.4, 1.2, '#EFA3B4')}
    `,
  },
  {
    id: 'cu_rainbow',
    pack: 'cute',
    label: 'Rainbow',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <path ${soft('d="M4 28 A16 16 0 0 1 36 28 L33.8 28 A13.8 13.8 0 0 0 6.2 28 Z"')} fill="url(#cuPink)"/>
      <path ${soft('d="M6.2 28 A13.8 13.8 0 0 1 33.8 28 L31.6 28 A11.6 11.6 0 0 0 8.4 28 Z"')} fill="#F8C9A8"/>
      <path ${soft('d="M8.4 28 A11.6 11.6 0 0 1 31.6 28 L29.4 28 A9.4 9.4 0 0 0 10.6 28 Z"')} fill="#F7DF8E"/>
      <path ${soft('d="M10.6 28 A9.4 9.4 0 0 1 29.4 28 L27.2 28 A7.2 7.2 0 0 0 12.8 28 Z"')} fill="#BCE6CC"/>
      <path ${soft('d="M12.8 28 A7.2 7.2 0 0 1 27.2 28 L26 28 A6 6 0 0 0 14 28 Z"')} fill="#A9D8F0"/>
      <ellipse ${soft('cx="7.4" cy="29.6" rx="5" ry="3.6"')} fill="url(#scWhite)"/>
      <ellipse ${soft('cx="11.4" cy="27.8" rx="4" ry="3.1"')} fill="url(#scWhite)"/>
      <ellipse ${soft('cx="15" cy="30" rx="3.8" ry="2.8"')} fill="url(#scWhite)"/>
      <ellipse ${soft('cx="32.6" cy="29.6" rx="5" ry="3.6"')} fill="url(#scWhite)"/>
      <ellipse ${soft('cx="28.6" cy="27.8" rx="4" ry="3.1"')} fill="url(#scWhite)"/>
      <ellipse ${soft('cx="25" cy="30" rx="3.8" ry="2.8"')} fill="url(#scWhite)"/>
      <path d="M5.8 29.6 q1.2 1.2 2.4 0 M13.8 30 q1.2 1.2 2.4 0 M31 29.6 q1.2 1.2 2.4 0 M23.8 30 q1.2 1.2 2.4 0" fill="none" stroke="#6B4A55" stroke-width=".85" stroke-linecap="round"/>
    `,
  },
  {
    id: 'cu_butterfly',
    pack: 'cute',
    label: 'Butterfly clip',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <path d="M18.8 12.6 Q17 7.6 14.8 6.4 M21.2 12.6 Q23 7.6 25.2 6.4" fill="none" stroke="#6B4A55" stroke-width="1.1" stroke-linecap="round"/>
      <circle cx="14.4" cy="6.2" r="1.1" fill="#6B4A55"/>
      <circle cx="25.6" cy="6.2" r="1.1" fill="#6B4A55"/>
      <path ${soft('d="M19 20 C13 10.6 5.6 10.4 4.6 16.2 C3.8 21 10.4 22.8 19 21.6 Z"')} fill="url(#cuLav)"/>
      <path ${soft('d="M21 20 C27 10.6 34.4 10.4 35.4 16.2 C36.2 21 29.6 22.8 21 21.6 Z"')} fill="url(#cuLav)"/>
      <path ${soft('d="M19 22.4 C12.6 23 7.4 25.6 8.4 30.2 C9.4 34.4 15.4 32.6 19 25.6 Z"')} fill="url(#cuLav)"/>
      <path ${soft('d="M21 22.4 C27.4 23 32.6 25.6 31.6 30.2 C30.6 34.4 24.6 32.6 21 25.6 Z"')} fill="url(#cuLav)"/>
      <ellipse cx="10.6" cy="17.2" rx="2.4" ry="1.8" fill="#EFE4FC" opacity=".7" transform="rotate(-24 10.6 17.2)"/>
      <ellipse cx="29.4" cy="17.2" rx="2.4" ry="1.8" fill="#EFE4FC" opacity=".7" transform="rotate(24 29.4 17.2)"/>
      <ellipse cx="12.6" cy="27.2" rx="1.9" ry="1.5" fill="#EFE4FC" opacity=".6"/>
      <ellipse cx="27.4" cy="27.2" rx="1.9" ry="1.5" fill="#EFE4FC" opacity=".6"/>
      <ellipse ${soft('cx="20" cy="21.4" rx="1.9" ry="8.4"')} fill="#6B4A55"/>
      <circle ${soft('cx="20" cy="13" r="2.2"')} fill="#6B4A55"/>
      <circle cx="19.3" cy="12.4" r=".7" fill="#EFE4FC" opacity=".9"/>
      <rect ${soft('x="17.6" y="34" width="4.8" height="2.6" rx="1.3"')} fill="url(#scGold)"/>
      <path d="M20 30 v3.4" stroke="#C9A227" stroke-width="1.1" stroke-linecap="round"/>
      ${khi(9.4, 14.4, 2.6, 1.2, 0.5)}
      ${sparkle(30.8, 10.4, 1.5, '#F2C443')}
    `,
  },
  {
    id: 'cu_lovebracelet',
    pack: 'cute',
    label: 'LOVE bracelet',
    type: 'object',
    style: 'resin-bright',
    svg: `
      ${beadRing(20, 21, 10.6, 15, ['#F6C6D4', '#D9C8F2', '#BEE7D2', '#FBE7A8', '#BFDCF2', '#F8D2B4'])}
      <text x="13.6" y="29.8" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="1.9" fill="#5A4A50">L</text>
      <text x="17.8" y="32.1" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="1.9" fill="#5A4A50">O</text>
      <text x="22.2" y="32.1" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="1.9" fill="#5A4A50">V</text>
      <text x="26.4" y="29.8" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="1.9" fill="#5A4A50">E</text>
      <circle cx="20" cy="33.9" r="1" fill="none" stroke="#B8860B" stroke-width=".75"/>
      <path ${soft('d="M20 37.4 C18.7 36.4 18.1 35.8 18.1 35.3 C18.1 34.9 18.45 34.6 18.85 34.6 C19.2 34.6 19.55 34.85 20 35.2 C20.45 34.85 20.8 34.6 21.15 34.6 C21.55 34.6 21.9 34.9 21.9 35.3 C21.9 35.8 21.3 36.4 20 37.4 Z"')} fill="url(#scGold)"/>
      ${khi(14.6, 12.4, 2.6, 1.4, 0.6)}
    `,
  },
  // Former Cute-originals sticker designs, ported to resin magnets when the
  // pack stopped shipping stickers. Sticker-only ideas (heart, cherries,
  // flower, star, milk, cookie, cloud, sparkles) are kept here; the rest
  // already existed as magnets above.
  {
    id: 'cu_love',
    pack: 'cute',
    label: 'Love',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <path ${soft('d="M20 33 C6 24 6 13 13 11 C17 10 20 14 20 16 C20 14 23 10 27 11 C34 13 34 24 20 33 Z"')} fill="url(#cuPinkDeep)"/>
      <path d="M20 29.4 C10.6 22.8 10.6 15.6 15.2 14.2 C18 13.4 19.6 15.8 20 17 C20.4 15.8 22 13.4 24.8 14.2 C29.4 15.6 29.4 22.8 20 29.4 Z" fill="url(#cuPink)"/>
      ${khi(14.8, 16.4, 3.4, 1.7, 0.55)}
      ${khi(25.6, 17.6, 1.8, 1, 0.35)}
    `,
  },
  {
    id: 'cu_cherry',
    pack: 'cute',
    label: 'Cherries',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <path d="M20 8 C17.6 14 14.6 20 12.6 24.6 M20 8 C23 14 25.6 19.6 27.4 23.6" fill="none" stroke="url(#scGreen)" stroke-width="2" stroke-linecap="round"/>
      <path ${soft('d="M20 8 C21.8 5.6 25.2 4.8 27.6 6.4 C26.2 9 23 9.6 20 8 Z"')} fill="url(#scGreen)"/>
      <circle ${soft('cx="13" cy="27.4" r="6.4"')} fill="url(#scRed)"/>
      <circle ${soft('cx="27" cy="26.6" r="6"')} fill="url(#scRed)"/>
      ${khi(10.6, 25, 2, 1.4, 0.55)}
      ${khi(24.8, 24.4, 1.8, 1.3, 0.5)}
      <path d="M10.8 27.6 q1.2 1.2 2.4 0 M15.4 27.6 q1.2 1.2 2.4 0" fill="none" stroke="#6B2A2A" stroke-width=".9" stroke-linecap="round"/>
    `,
  },
  {
    id: 'cu_flower',
    pack: 'cute',
    label: 'Flower',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <ellipse ${soft('cx="12.2" cy="29.4" rx="4.8" ry="2.6" transform="rotate(-38 12.2 29.4)"')} fill="#9CCB8A"/>
      <ellipse ${soft('cx="27.8" cy="29.4" rx="4.8" ry="2.6" transform="rotate(38 27.8 29.4)"')} fill="#9CCB8A"/>
      ${[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => `<ellipse ${soft(`cx="20" cy="11.6" rx="4.4" ry="7" transform="rotate(${deg} 20 20)"`)} fill="url(#cuCream)"/>`).join('\n      ')}
      <circle ${soft('cx="20" cy="20" r="5.4"')} fill="url(#scGoldRadial)"/>
      <circle cx="18.2" cy="18.2" r="1" fill="#E8A93A"/>
      <circle cx="22.2" cy="20.4" r=".9" fill="#E8A93A"/>
      <circle cx="20.2" cy="22.8" r=".8" fill="#E8A93A"/>
      ${khi(15.6, 14.6, 2.2, 1.2, 0.7)}
    `,
  },
  {
    id: 'cu_macaron',
    pack: 'cute',
    label: 'Macaron',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <path ${soft('d="M9.4 25.6 Q9.4 33.2 20 33.2 Q30.6 33.2 30.6 25.6 Z"')} fill="url(#cuPinkDeep)"/>
      <path ${soft('d="M9.4 17 Q9.4 8.6 20 8.6 Q30.6 8.6 30.6 17 Q30.6 21 20 21 Q9.4 21 9.4 17 Z"')} fill="url(#cuPink)"/>
      <path d="M11.4 16.4 H28.6 M12.2 20 H27.8 M11 24 H29 M12.4 26.6 H27.6" stroke="rgba(255,255,255,.32)" stroke-width=".8"/>
      <path ${soft('d="M11 20.8 Q20 24 29 20.8 L29.4 24 Q20 27.4 10.6 24 Z"')} fill="#FFF3D8"/>
      <path d="M12 21.8 Q20 24.6 28 21.8" fill="none" stroke="rgba(200,150,110,.35)" stroke-width=".7"/>
      <path d="M10.4 18.4 Q10.4 16.2 12.6 15.6" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2" stroke-linecap="round"/>
      ${khi(13.4, 12.6, 3, 1.6, 0.65)}
    `,
  },
  {
    id: 'cu_cupcake',
    pack: 'cute',
    label: 'Cupcake',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <path ${soft('d="M12.2 24 H27.8 L25.4 34.6 Q20 36.6 14.6 34.6 Z"')} fill="url(#cuPinkDeep)"/>
      <path d="M15 25 L14 34 M18 25 L17.4 35 M21 25 V35.6 M24 25 L24.6 35 M27 25 L26 34" stroke="#A9536D" stroke-width=".6" opacity=".5"/>
      <path ${soft('d="M10.6 24.4 Q9.6 19.8 14 18.8 Q14.2 13.6 20 13.6 Q25.8 13.6 26 18.8 Q30.4 19.8 29.4 24.4 Z"')} fill="url(#cuPink)"/>
      <ellipse cx="16.2" cy="20.6" rx="4.2" ry="3.2" fill="url(#cuPink)" opacity=".85"/>
      <ellipse cx="23.8" cy="20" rx="3.8" ry="3" fill="url(#cuPink)" opacity=".85"/>
      <circle ${soft('cx="20" cy="10.6" r="2.8"')} fill="url(#scRed)"/>
      <path d="M20 8 V5 M20 5 Q22 3.2 23.8 4.4" fill="none" stroke="#3BA55D" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M17 16.4 Q20 14 23 16.4" fill="none" stroke="#fff" stroke-width=".8" opacity=".5"/>
      <rect x="17.6" y="20.4" width="2.4" height="1.1" rx=".5" fill="#F2C443" transform="rotate(-18 18.8 20.9)"/>
      <rect x="22" y="21.6" width="2.2" height="1.1" rx=".5" fill="#9AEEE2" transform="rotate(16 23.1 22.1)"/>
      <rect x="19.8" y="17.8" width="2" height="1" rx=".5" fill="#D3C2F5" transform="rotate(24 20.8 18.3)"/>
      ${khi(14.8, 16.8, 2.4, 1.4, 0.55)}
    `,
  },
  {
    id: 'cu_shake',
    pack: 'cute',
    label: 'Strawberry shake',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <g transform="rotate(14 26 10)">
        <rect ${soft('x="24.6" y="1.6" width="3.4" height="14" rx="1.7"')} fill="url(#cuPink)"/>
        <rect x="25.5" y="2.2" width=".8" height="12.8" rx=".4" fill="#fff" opacity=".6"/>
      </g>
      <path ${soft('d="M12.6 14.2 L27.4 14.2 L25.4 34.8 Q20 36.6 14.6 34.8 Z"')} fill="url(#ktMilk)"/>
      <path ${soft('d="M13.8 18.2 L26.2 18.2 L24.6 33.8 Q20 35 15.4 33.8 Z"')} fill="url(#cuPink)"/>
      <ellipse ${soft('cx="20" cy="14.2" rx="7.4" ry="2.4"')} fill="url(#scWhite)"/>
      <path ${soft('d="M12.6 13.8 Q12.6 7.6 20 7.6 Q27.4 7.6 27.4 13.8 Z"')} fill="#fff" opacity=".3"/>
      <path d="M13.6 11.8 Q20 14 26.4 11.8" fill="none" stroke="#fff" stroke-width=".8" opacity=".5"/>
      <path ${soft('d="M9.4 9.8 C10.6 8.2 13 8 14.2 9.2 C13.2 11.4 10.6 11.6 9.4 9.8 Z"')} fill="url(#scRed)"/>
      <path d="M11.6 9.4 L11.2 7.6" stroke="#3BA55D" stroke-width="1.1" stroke-linecap="round"/>
      <text x="20" y="31.6" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="3.6" fill="#8E3A52">SHAKE</text>
      ${khi(15.2, 20.4, 1.8, 6, 0.4)}
    `,
  },
  {
    id: 'cu_cookie',
    pack: 'cute',
    label: 'Cookie',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <mask id="cookieBite">
        <rect x="0" y="0" width="40" height="40" fill="#fff"/>
        <circle cx="34" cy="10.4" r="5.8" fill="#000"/>
        <circle cx="36.6" cy="17.4" r="2.6" fill="#000"/>
      </mask>
      <g mask="url(#cookieBite)">
        <circle ${soft('cx="19.6" cy="21" r="13.2"')} fill="url(#cuToast)"/>
        <circle ${soft('cx="19.6" cy="21" r="10.6"')} fill="url(#ktBread)"/>
        <circle cx="14.4" cy="17.2" r="1.5" fill="#6B3E1E"/>
        <circle cx="23.6" cy="15.6" r="1.4" fill="#6B3E1E"/>
        <circle cx="25.8" cy="23.4" r="1.5" fill="#6B3E1E"/>
        <circle cx="17.2" cy="26.6" r="1.3" fill="#6B3E1E"/>
        <circle cx="13.2" cy="22.6" r="1.1" fill="#6B3E1E"/>
        <circle cx="21.2" cy="22" r="1.2" fill="#6B3E1E"/>
        <path d="M12.6 17.8 Q19.6 14.2 27 17.4" fill="none" stroke="rgba(255,255,255,.35)" stroke-width=".9" stroke-linecap="round"/>
      </g>
      <circle cx="33.2" cy="6.4" r="1" fill="#B9832F"/>
      <circle cx="35.8" cy="13" r=".8" fill="#B9832F"/>
      <circle cx="30.6" cy="4.6" r=".7" fill="#B9832F"/>
      ${khi(13.4, 15, 2.8, 1.5, 0.45)}
    `,
  },
  {
    id: 'cu_cloud',
    pack: 'cute',
    label: 'Sleepy cloud',
    type: 'object',
    style: 'resin-bright',
    svg: `
      <ellipse cx="20" cy="31" rx="10.6" ry="2.8" fill="#A9A6B4" opacity=".2"/>
      <ellipse ${soft('cx="13.4" cy="24.6" rx="7.4" ry="6"')} fill="url(#scWhite)"/>
      <ellipse ${soft('cx="20.4" cy="19.4" rx="8" ry="7.2"')} fill="url(#scWhite)"/>
      <ellipse ${soft('cx="27.6" cy="23.4" rx="6.6" ry="5.6"')} fill="url(#scWhite)"/>
      <ellipse ${soft('cx="20.4" cy="27" rx="11" ry="5.2"')} fill="url(#scWhite)"/>
      <path ${soft('d="M25.4 11.4 L27.8 3.4 L29.8 12.2 Z"')} fill="url(#scGold)"/>
      <path d="M15.8 22.4 q1.8 1.7 3.6 0 M21.6 22.4 q1.8 1.7 3.6 0" fill="none" stroke="#7A7E8C" stroke-width="1.1" stroke-linecap="round"/>
      <path d="M15.2 14.6 Q12.8 11.4 9.6 12.6" fill="none" stroke="#8E6FD0" stroke-width="1.2" stroke-linecap="round"/>
      <circle cx="9" cy="12.4" r="1.2" fill="#8468BD"/>
      <circle cx="10.4" cy="14.6" r="1" fill="#A78FDF"/>
      <ellipse cx="15.2" cy="25.6" rx="2" ry="1.4" fill="#F7C3D0" opacity=".7"/>
      <ellipse cx="25.8" cy="25.6" rx="2" ry="1.4" fill="#F7C3D0" opacity=".7"/>
      ${khi(15.4, 16.4, 3, 1.6, 0.55)}
      ${sparkle(30.6, 10.6, 2, '#F2C443')}
      ${sparkle(10.4, 12.4, 1.4, '#EFA3B4')}
    `,
  },
  {
    id: 'cu_sparkle',
    pack: 'cute',
    label: 'Sparkles',
    type: 'object',
    style: 'resin-bright',
    svg: `
      ${sparkle(19.4, 20, 12, 'url(#scGoldRadial)')}
      ${sparkle(32, 9.4, 4.8, 'url(#scGold)')}
      ${sparkle(32.2, 30.2, 4, 'url(#scGold)')}
      <circle cx="10" cy="9" r="1" fill="#E4B94F"/>
      <circle cx="10.4" cy="31.2" r=".8" fill="#E4B94F"/>
      ${khi(15.4, 15, 2.4, 1.2, 0.55)}
    `,
  },

  // --- Diwali --------------------------------------------------------------
  {
    id: 'dv_diya',
    pack: 'diwali',
    label: 'Clay diya',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M7.4 23.4 Q20 20.8 32.6 23.4 Q31 30.6 20 32.6 Q9 30.6 7.4 23.4 Z"')} fill="url(#dvClay)"/>
      <path ${soft('d="M31.6 23.6 Q36.8 21.8 38.2 18.6 L33.4 19.3 Q31.4 21.2 30.4 23.6 Z"')} fill="url(#dvClay)"/>
      <ellipse ${soft('cx="20" cy="23.5" rx="12.4" ry="2.7"')} fill="url(#dvBrass)"/>
      <ellipse cx="20" cy="23.5" rx="9.4" ry="1.7" fill="#6E4214"/>
      <path d="M32.2 19.6 Q33.4 17.4 33.7 15.9" stroke="#3A2A20" stroke-width=".9" stroke-linecap="round"/>
      <path ${soft('d="M33.7 17 C32 13 34.6 9.4 37 7.4 C38 11.4 36.4 15 33.7 17 Z"')} fill="url(#dvFlame)"/>
      <path d="M34.5 15.4 C33.7 12.8 35 10.6 36.2 9.4 C36.6 12 35.7 14.2 34.5 15.4 Z" fill="#FFF7CE" opacity=".85"/>
      <circle cx="12.4" cy="26.4" r=".9" fill="#8E5A20" opacity=".55"/>
      <circle cx="17" cy="27.5" r=".9" fill="#8E5A20" opacity=".55"/>
      <circle cx="21.6" cy="27.8" r=".9" fill="#8E5A20" opacity=".55"/>
      <circle cx="26.2" cy="26.8" r=".9" fill="#8E5A20" opacity=".55"/>
      ${khi(13.2, 22.2, 4, 1.2, 0.5)}
    `,
  },
  {
    id: 'dv_marigold',
    pack: 'diwali',
    label: 'Marigold',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M20 21.4 V35.6" stroke="url(#dvLeaf)" stroke-width="1.6" stroke-linecap="round"/>
      <path ${soft('d="M20 29.4 C13.4 28.4 10.2 24.6 9.6 21 C14.8 20.8 19.2 23.6 20 28 Z"')} fill="url(#dvLeaf)"/>
      <path ${soft('d="M20 31 C26.2 30 29.6 26.8 30.4 23 C25.4 22.8 21.2 25.2 20 29.4 Z"')} fill="url(#dvLeaf)"/>
      ${Array.from({ length: 9 }, (_, i) => `<ellipse ${soft(`cx="20" cy="9.6" rx="3.5" ry="5.4" transform="rotate(${i * 40} 20 17)"`)} fill="url(#dvMarigoldRadial)"/>`).join('\n      ')}
      <circle ${soft('cx="20" cy="17" r="4.6"')} fill="#E08A14"/>
      <circle cx="20" cy="17" r="2.7" fill="#B85E08"/>
      <circle cx="19.2" cy="16.2" r=".8" fill="#F7C95A" opacity=".8"/>
      ${khi(16.4, 8.6, 1.8, 1, 0.55)}
    `,
  },
  {
    id: 'dv_lantern',
    pack: 'diwali',
    label: 'Paper lantern',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M20 2.6 V8" stroke="#8C5A14" stroke-width="1.1" stroke-linecap="round"/>
      <circle cx="20" cy="7.6" r="1.3" fill="url(#dvBrass)"/>
      <path ${soft('d="M20 9 L31.6 18.6 L20 31.4 L8.4 18.6 Z"')} fill="url(#dvPlum)"/>
      <path ${soft('d="M20 11.4 L28.8 18.6 L20 28.4 L11.2 18.6 Z"')} fill="url(#dvBrass)"/>
      <path ${soft('d="M20 14 L25.6 18.6 L20 25 L14.4 18.6 Z"')} fill="url(#dvMarigoldRadial)"/>
      <path d="M20 9 V31.4 M8.4 18.6 H31.6" stroke="rgba(255,240,200,.4)" stroke-width=".7"/>
      <circle cx="20" cy="18.6" r="1.6" fill="#8E3A21"/>
      <path d="M20 31.4 V34.4" stroke="#8C5A14" stroke-width="1" stroke-linecap="round"/>
      <path d="M20 34.2 v2.6 M17.8 34.2 v1.7 M22.2 34.2 v1.7" stroke="url(#dvBrass)" stroke-width="1.2" stroke-linecap="round"/>
      ${khi(15, 14.4, 3.2, 1.4, 0.55)}
    `,
  },
  {
    id: 'dv_rangoli',
    pack: 'diwali',
    label: 'Rangoli',
    type: 'object',
    style: 'resin',
    svg: `
      <circle ${soft('cx="20" cy="20" r="17"')} fill="url(#dvPlum)"/>
      <circle cx="20" cy="20" r="14.6" fill="none" stroke="url(#dvBrass)" stroke-width="1.3"/>
      ${Array.from({ length: 12 }, (_, i) => `<ellipse ${soft(`cx="20" cy="9.4" rx="2.7" ry="4.4" transform="rotate(${i * 30} 20 20)"`)} fill="url(#dvMarigoldRadial)"/>`).join('\n      ')}
      <circle ${soft('cx="20" cy="20" r="9.2"')} fill="url(#dvCream)"/>
      <circle ${soft('cx="20" cy="20" r="6.6"')} fill="url(#dvMarigoldRadial)"/>
      <circle ${soft('cx="20" cy="20" r="3.1"')} fill="url(#dvPlum)"/>
      <circle cx="20" cy="20" r="1.2" fill="url(#dvBrass)"/>
      ${Array.from({ length: 8 }, (_, i) => {
        const a = (i * 45 * Math.PI) / 180;
        return `<circle cx="${(20 + Math.cos(a) * 12).toFixed(2)}" cy="${(20 + Math.sin(a) * 12).toFixed(2)}" r=".8" fill="#FFEFC4" opacity=".85"/>`;
      }).join('\n      ')}
      ${khi(12, 13, 4, 2, 0.35)}
    `,
  },
  {
    id: 'dv_sparkler',
    pack: 'diwali',
    label: 'Sparkler',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="18.9" y="16" width="2.2" height="18" rx="1.1"')} fill="url(#scSteel)"/>
      ${Array.from({ length: 10 }, (_, i) => {
        const a = ((i * 36 - 90) * Math.PI) / 180;
        const x1 = 20 + Math.cos(a) * 4;
        const y1 = 14 + Math.sin(a) * 4;
        const x2 = 20 + Math.cos(a) * 10.6;
        const y2 = 14 + Math.sin(a) * 10.6;
        return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${i % 2 ? '#FFE08A' : '#F7B23B'}" stroke-width="1.2" stroke-linecap="round"/>`;
      }).join('\n      ')}
      ${sparkle(20, 4.2, 2.4, '#FFF9D8')}
      ${sparkle(31.4, 9.4, 1.8, '#FFE08A')}
      ${sparkle(8.6, 9.6, 1.6, '#FFE08A')}
      <circle cx="20" cy="14" r="3.6" fill="#FFF9D8"/>
      <circle cx="20" cy="14" r="2" fill="#FFC93C"/>
      ${khi(17.6, 26, 1, 4.4, 0.6)}
    `,
  },
  {
    id: 'dv_ladoo',
    pack: 'diwali',
    label: 'Ladoo tray',
    type: 'object',
    style: 'resin',
    svg: `
      <ellipse ${soft('cx="20" cy="31.4" rx="13.8" ry="3.2"')} fill="url(#dvBrass)"/>
      <ellipse cx="20" cy="30.8" rx="11" ry="2" fill="#B8860B" opacity=".45"/>
      <circle ${soft('cx="12.8" cy="23.8" r="5.4"')} fill="url(#dvMarigoldRadial)"/>
      <circle ${soft('cx="20" cy="21.2" r="5.8"')} fill="url(#dvMarigoldRadial)"/>
      <circle ${soft('cx="27.2" cy="23.8" r="5.4"')} fill="url(#dvMarigoldRadial)"/>
      ${Array.from({ length: 10 }, (_, i) => {
        const a = (i * 36 * Math.PI) / 180;
        const x = 20 + Math.cos(a) * 3.2;
        const y = 20 + Math.sin(a) * 3.2;
        return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r=".55" fill="#B85E08"/>`;
      }).join('\n      ')}
      <circle cx="12" cy="21.8" r=".65" fill="#4F9A44"/>
      <circle cx="27.8" cy="21.6" r=".65" fill="#4F9A44"/>
      <circle cx="20" cy="17.2" r=".7" fill="#4F9A44"/>
      ${khi(17.4, 15, 2.6, 1.5, 0.7)}
      ${khi(10.2, 21.4, 1.8, 1.1, 0.6)}
      ${khi(25, 21.4, 1.8, 1.1, 0.6)}
    `,
  },

  // --- Christmas -----------------------------------------------------------
  {
    id: 'cm_tree',
    pack: 'christmas',
    label: 'Christmas tree',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="18.3" y="29.6" width="3.4" height="6.2" rx="1"')} fill="url(#cmGinger)"/>
      <path ${soft('d="M20 21 L33 34 H7 Z"')} fill="url(#cmPine)"/>
      <path ${soft('d="M20 14 L30.4 26 H9.6 Z"')} fill="url(#cmPine)"/>
      <path ${soft('d="M20 7.8 L27.4 18.4 H12.6 Z"')} fill="url(#cmPine)"/>
      ${star5(20, 5.6, 3.6, 1.5, 'url(#scGold)')}
      <circle cx="14" cy="29" r="1.5" fill="url(#cmRed)"/>
      <circle cx="25" cy="30.4" r="1.5" fill="url(#scGold)"/>
      <circle cx="22.6" cy="22" r="1.3" fill="url(#cmRed)"/>
      <circle cx="17.4" cy="16.6" r="1.1" fill="url(#scGold)"/>
      <circle cx="11.4" cy="32" r="1.1" fill="url(#scGold)"/>
      <circle cx="29" cy="32.4" r="1.1" fill="url(#cmCream)"/>
      ${khi(15.4, 11.6, 2.2, 1.2, 0.35)}
    `,
  },
  {
    id: 'cm_gift',
    pack: 'christmas',
    label: 'Wrapped gift',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="8.6" y="19.4" width="22.8" height="14.8" rx="2"')} fill="url(#cmRed)"/>
      <rect ${soft('x="7" y="14.6" width="26" height="6.4" rx="2"')} fill="url(#cmRed)"/>
      <rect x="18.2" y="14.6" width="3.6" height="19.6" fill="url(#scGold)"/>
      <rect x="7" y="21.4" width="26" height="3.6" fill="url(#scGold)"/>
      <path ${soft('d="M20 14.6 C15.6 14.6 12.6 10.4 15 7.8 C17.6 5 20 8.8 20 11.6 Z"')} fill="url(#scGold)"/>
      <path ${soft('d="M20 14.6 C24.4 14.6 27.4 10.4 25 7.8 C22.4 5 20 8.8 20 11.6 Z"')} fill="url(#scGold)"/>
      <circle ${soft('cx="20" cy="13.4" r="2.2"')} fill="url(#scGold)"/>
      <circle cx="12" cy="26.4" r=".7" fill="#FFFDF6" opacity=".5"/>
      <circle cx="16.4" cy="30.4" r=".7" fill="#FFFDF6" opacity=".5"/>
      <circle cx="26.8" cy="25.6" r=".7" fill="#FFFDF6" opacity=".5"/>
      <circle cx="29.4" cy="30" r=".7" fill="#FFFDF6" opacity=".5"/>
      ${khi(10.6, 16.6, 3, 1.2, 0.55)}
    `,
  },
  {
    id: 'cm_candycane',
    pack: 'christmas',
    label: 'Candy cane',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M21 35 V15.4 Q21 8.6 27.6 8.6 Q34 8.6 34 15" fill="none" stroke="rgba(70,45,20,.38)" stroke-width="7.1"/>
      <path d="M21 35 V15.4 Q21 8.6 27.6 8.6 Q34 8.6 34 15" fill="none" stroke="url(#cmCream)" stroke-width="6.2" stroke-linecap="round"/>
      <path d="M21 35 V15.4 Q21 8.6 27.6 8.6 Q34 8.6 34 15" fill="none" stroke="url(#cmRed)" stroke-width="6.2" stroke-linecap="butt" stroke-dasharray="3.2 3.6"/>
      <path d="M19 33.4 V16 Q19 11.6 22 9.8" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.2" stroke-linecap="round"/>
      ${khi(30.8, 9.8, 1.6, .9, 0.7)}
    `,
  },
  {
    id: 'cm_gingerbread',
    pack: 'christmas',
    label: 'Gingerbread',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M14.6 20.6 L7.6 25.6" stroke="url(#cmGinger)" stroke-width="4.6" stroke-linecap="round"/>
      <path d="M25.4 20.6 L32.4 25.6" stroke="url(#cmGinger)" stroke-width="4.6" stroke-linecap="round"/>
      <path d="M16.8 28.6 L15.2 34.6" stroke="url(#cmGinger)" stroke-width="4.6" stroke-linecap="round"/>
      <path d="M23.2 28.6 L24.8 34.6" stroke="url(#cmGinger)" stroke-width="4.6" stroke-linecap="round"/>
      <path ${soft('d="M14.6 17.4 Q20 15.4 25.4 17.4 L26.4 27.6 Q20 30 13.6 27.6 Z"')} fill="url(#cmGinger)"/>
      <circle ${soft('cx="20" cy="10.8" r="5.6"')} fill="url(#cmGinger)"/>
      <path d="M9.6 24.4 l1.2 -1.3 1.2 1.3 M10.4 27.2 l1.2 -1.3 1.2 1.3" fill="none" stroke="#FFFCF3" stroke-width="1" stroke-linecap="round"/>
      <path d="M30.4 24.4 l-1.2 -1.3 -1.2 1.3 M29.6 27.2 l-1.2 -1.3 -1.2 1.3" fill="none" stroke="#FFFCF3" stroke-width="1" stroke-linecap="round"/>
      <path d="M16 33.4 h2.4 M22.8 33.4 h2.4" stroke="#FFFCF3" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="18" cy="10.4" r=".75" fill="#3E2312"/>
      <circle cx="22" cy="10.4" r=".75" fill="#3E2312"/>
      <path d="M18.4 12.6 q1.6 1.4 3.2 0" fill="none" stroke="#3E2312" stroke-width=".9" stroke-linecap="round"/>
      <circle cx="16.2" cy="11.8" r="1.1" fill="#F08A80" opacity=".5"/>
      <circle cx="23.8" cy="11.8" r="1.1" fill="#F08A80" opacity=".5"/>
      <circle cx="20" cy="21.4" r="1" fill="#C8392F"/>
      <circle cx="20" cy="24.6" r="1" fill="#2C6B2B"/>
      ${khi(16.8, 8.2, 2, 1.1, 0.6)}
    `,
  },
  {
    id: 'cm_stocking',
    pack: 'christmas',
    label: 'Stocking',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M29 6 Q33 8 29 11.4" stroke="url(#cmCream)" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <path ${soft('d="M13 14.4 H28 V24.2 C28 29.4 25 32.4 20 32.4 H12 C9.4 32.4 8 30.4 8 28 C8 25.4 10 24.2 13 24.2 Z"')} fill="url(#cmRed)"/>
      <rect ${soft('x="11.6" y="8.6" width="18.2" height="6.8" rx="2.4"')} fill="url(#cmCream)"/>
      <ellipse cx="25" cy="28" rx="3.4" ry="2.6" fill="#E8D6B4"/>
      <ellipse cx="10.6" cy="27.4" rx="2.6" ry="2.2" fill="#E8D6B4"/>
      <g stroke="#FFFCF3" stroke-width=".9" stroke-linecap="round">
        <path d="M20 16 V22.2 M17.2 17.5 L22.8 20.7 M22.8 17.5 L17.2 20.7"/>
      </g>
      <circle cx="20" cy="17.4" r=".9" fill="#FFFCF3"/>
      ${khi(14.4, 11, 3.4, 1.4, 0.6)}
      ${khi(13.6, 20, 1.4, 3, 0.35)}
    `,
  },
  {
    id: 'cm_bauble',
    pack: 'christmas',
    label: 'Bauble',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M20 3.4 V6.2" stroke="#8C6A14" stroke-width="1.2" stroke-linecap="round"/>
      <circle cx="20" cy="6.2" r="1.6" fill="none" stroke="url(#scSteel)" stroke-width=".9"/>
      <rect ${soft('x="17.3" y="7" width="5.4" height="4.2" rx="1.2"')} fill="url(#scSteel)"/>
      <circle ${soft('cx="20" cy="21.6" r="12.6"')} fill="url(#cmRed)"/>
      <path d="M9.2 16.4 Q20 22.8 30.8 16.4" fill="none" stroke="url(#scGold)" stroke-width="1.8" opacity=".9"/>
      <path d="M8.4 24.2 Q20 29.2 31.6 24.2" fill="none" stroke="url(#scGold)" stroke-width="1.8" opacity=".9"/>
      <g stroke="#FFFCF3" stroke-width=".9" stroke-linecap="round">
        <path d="M20 17.6 V25.6 M16.6 19.6 L23.4 23.6 M23.4 19.6 L16.6 23.6"/>
      </g>
      ${khi(14.6, 14.2, 4.2, 2.6, 0.55)}
    `,
  },
  {
    id: 'cm_holly',
    pack: 'christmas',
    label: 'Holly',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M20 21 C14 19.6 9.6 14 10.4 6.6 C16.2 7.2 20 13 20 21 Z"')} fill="url(#cmPine)"/>
      <path ${soft('d="M20.4 21 C26.4 19.6 30.8 14 30 6.6 C24.2 7.2 20.4 13 20.4 21 Z"')} fill="url(#cmPine)"/>
      <path ${soft('d="M20 22.4 C20 15.6 24.4 10.4 31 10.6 C30.4 17.4 25.6 22 20 22.4 Z"')} fill="url(#cmPine)"/>
      <path d="M15 13 L17.4 16 M13.4 9.4 L16.4 12" stroke="#2C6B2B" stroke-width=".7" opacity=".7"/>
      <circle ${soft('cx="15" cy="24" r="3.2"')} fill="url(#cmRed)"/>
      <circle ${soft('cx="25" cy="24" r="3.2"')} fill="url(#cmRed)"/>
      <circle ${soft('cx="20" cy="26.6" r="3"')} fill="url(#cmRed)"/>
      <circle cx="14" cy="23" r=".9" fill="#F7B6B0" opacity=".7"/>
      <circle cx="24" cy="23" r=".9" fill="#F7B6B0" opacity=".7"/>
      ${khi(12, 10, 2, 3, 0.25)}
    `,
  },
  {
    id: 'cm_bells',
    pack: 'christmas',
    label: 'Jingle bells',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M17.4 13.6 L12.2 15.4 M22.6 13.6 L27.8 17.2" stroke="#8C6A14" stroke-width="1.2" stroke-linecap="round"/>
      <path ${soft('d="M20 12.6 C15.4 6.2 9.8 6.4 9.2 9.8 C8.6 13.2 14.6 14.6 20 12.6 Z"')} fill="url(#cmRed)"/>
      <path ${soft('d="M20 12.6 C24.6 6.2 30.2 6.4 30.8 9.8 C31.4 13.2 25.4 14.6 20 12.6 Z"')} fill="url(#cmRed)"/>
      <circle ${soft('cx="20" cy="12.6" r="2.6"')} fill="url(#cmRed)"/>
      <path ${soft('d="M12 14.4 C7.8 14.4 6.4 17.8 6.4 21.2 C6.4 25.2 5.4 27.4 4.6 28.6 L19.4 28.6 C18.6 27.4 17.6 25.2 17.6 21.2 C17.6 17.8 16.2 14.4 12 14.4 Z"')} fill="url(#scGold)"/>
      <ellipse ${soft('cx="12" cy="28.6" rx="7.6" ry="2.3"')} fill="url(#scGold)"/>
      <ellipse cx="12" cy="29.2" rx="6" ry="1.3" fill="#B8860B" opacity=".5"/>
      <circle ${soft('cx="12" cy="31.6" r="1.9"')} fill="#8C6A14"/>
      <path ${soft('d="M28 17.6 C23.8 17.6 22.4 21 22.4 24.4 C22.4 28.4 21.4 30.4 20.6 31.6 L35.4 31.6 C34.6 30.4 33.6 28.4 33.6 24.4 C33.6 21 32.2 17.6 28 17.6 Z"')} fill="url(#scGold)"/>
      <ellipse ${soft('cx="28" cy="31.6" rx="7.6" ry="2.3"')} fill="url(#scGold)"/>
      <ellipse cx="28" cy="32.2" rx="6" ry="1.3" fill="#B8860B" opacity=".5"/>
      <circle ${soft('cx="28" cy="34.4" r="1.9"')} fill="#8C6A14"/>
      ${khi(9, 19.4, 2.2, 3.8, 0.5)}
      ${khi(24.6, 22.6, 1.8, 3.2, 0.45)}
      ${khi(16.4, 10.4, 2.2, 1.1, 0.4)}
      ${sparkle(34.4, 9.4, 1.6, '#FFF4C2')}
      ${sparkle(5.6, 14, 1.2, '#FFC2D0')}
    `,
  },

  // --- New Year countdown --------------------------------------------------
  {
    id: 'ny_hat',
    pack: 'new_year',
    label: 'Party hat',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M20 7.4 Q16 7.6 14.4 12 L9.4 28.6 Q20 33.4 30.6 28.6 L25.6 12 Q24 8.2 20 7.4 Z"')} fill="url(#nyPurple)"/>
      <path d="M15.2 15.6 Q20 18.4 24.8 15.6" fill="none" stroke="url(#nyGold)" stroke-width="2.2"/>
      <path d="M12.4 22 Q20 25 27.6 22" fill="none" stroke="url(#nyGold)" stroke-width="2.2"/>
      <path d="M10.4 27 Q20 30.4 29.6 27" fill="none" stroke="url(#nyGold)" stroke-width="2.2"/>
      <ellipse ${soft('cx="20" cy="28.8" rx="11.4" ry="2.6"')} fill="url(#nyGold)"/>
      <circle ${soft('cx="20" cy="5.4" r="3.2"')} fill="url(#nyTeal)"/>
      ${sparkle(30.6, 9.4, 1.8, '#FFF4C2')}
      ${sparkle(9.2, 13.4, 1.4, '#FFC2D0')}
      ${khi(17, 11, 2, 4, 0.5)}
    `,
  },
  {
    id: 'ny_clock',
    pack: 'new_year',
    label: 'Midnight clock',
    type: 'object',
    style: 'resin',
    svg: `
      <circle ${soft('cx="12" cy="6.6" r="3.2"')} fill="url(#nyGold)"/>
      <circle ${soft('cx="28" cy="6.6" r="3.2"')} fill="url(#nyGold)"/>
      <path d="M14 8.2 L17 10.6 M26 8.2 L23 10.6" stroke="#8C6A14" stroke-width="1.4" stroke-linecap="round"/>
      <circle ${soft('cx="20" cy="23" r="14"')} fill="url(#nyNavy)"/>
      <circle cx="20" cy="23" r="11.6" fill="url(#cmCream)"/>
      ${Array.from({ length: 12 }, (_, i) => {
        const a = ((i * 30 - 90) * Math.PI) / 180;
        const x1 = 20 + Math.cos(a) * 9.6;
        const y1 = 23 + Math.sin(a) * 9.6;
        const x2 = 20 + Math.cos(a) * 10.6;
        const y2 = 23 + Math.sin(a) * 10.6;
        return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="#223A6B" stroke-width="${i % 3 === 0 ? 1.1 : .6}" stroke-linecap="round"/>`;
      }).join('\n      ')}
      <path d="M20 23 V13.4 M20 23 L25 15.4" stroke="#223A6B" stroke-width="1.7" stroke-linecap="round"/>
      <circle cx="20" cy="23" r="1.5" fill="url(#nyGold)"/>
      <circle cx="20" cy="23" r="14" fill="none" stroke="url(#nyGold)" stroke-width="1.4"/>
      ${khi(14, 16, 3.6, 2.2, 0.4)}
    `,
  },
  {
    id: 'ny_balloon',
    pack: 'new_year',
    label: 'Balloon',
    type: 'object',
    style: 'resin',
    svg: `
      <ellipse ${soft('cx="27" cy="10.8" rx="4.8" ry="5.8"')} fill="url(#nyTeal)"/>
      <path d="M27 16.6 q1.4 1.2 0 2.2 q-1.4 1 0 2" fill="none" stroke="#14635C" stroke-width=".8"/>
      <ellipse ${soft('cx="18.4" cy="18.4" rx="8.8" ry="10.4"')} fill="url(#nyPink)"/>
      <path ${soft('d="M18.4 28.6 L16.6 31 L20.2 31 Z"')} fill="#C24967"/>
      <path d="M18.4 31 C15.4 33.4 21.4 34.6 18.4 37.6" fill="none" stroke="#A83B55" stroke-width=".9" stroke-linecap="round"/>
      ${khi(14.4, 13.4, 3, 4.2, 0.5)}
      ${khi(25.4, 7.4, 1.6, 2.4, 0.5)}
    `,
  },
  {
    id: 'ny_popper',
    pack: 'new_year',
    label: 'Confetti popper',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="6.6" y="28.4" width="8.6" height="4.6" rx="2" transform="rotate(-38 6.6 28.4)"')} fill="url(#nyGold)"/>
      <path ${soft('d="M12.6 31.4 L26.4 13.6 Q23 11.2 20.6 13.4 L7.4 28.2 Z"')} fill="url(#nyTeal)"/>
      <ellipse ${soft('cx="24.6" cy="14.4" rx="4.2" ry="2" transform="rotate(-52 24.6 14.4)"')} fill="#14635C"/>
      <path d="M27.6 12.4 c3.4 -1.4 5 -4.2 4.2 -7.4" fill="none" stroke="url(#nyGold)" stroke-width="1.4" stroke-linecap="round"/>
      ${Array.from({ length: 9 }, (_, i) => {
        const x = 26 + (i % 3) * 4.4;
        const y = 4 + Math.floor(i / 3) * 3.4;
        const fill = ['#FFC2D0', '#FFE08A', '#9AEEE2', '#D3C2F5'][i % 4];
        return `<rect x="${x}" y="${y}" width="2" height="1.4" rx=".4" fill="${fill}" transform="rotate(${i * 23 - 20} ${x} ${y})"/>`;
      }).join('\n      ')}
      ${sparkle(34.6, 6, 2, '#FFF4C2')}
      ${sparkle(25.4, 9.4, 1.4, '#FFC2D0')}
      ${khi(14.4, 25.4, 1.2, 3.4, 0.45)}
    `,
  },
  {
    id: 'ny_noisemaker',
    pack: 'new_year',
    label: 'Party blower',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="5.2" y="27.6" width="6.4" height="4.8" rx="1.8"')} fill="url(#nyGold)"/>
      <path d="M10.4 30.2 C13.4 24.6 18.4 20.4 24.6 18 C27.6 16.8 29.6 15.2 30.8 12.6" fill="none" stroke="rgba(70,45,20,.38)" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M10.4 30.2 C13.4 24.6 18.4 20.4 24.6 18 C27.6 16.8 29.6 15.2 30.8 12.6" fill="none" stroke="url(#nyPink)" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M10.4 30.2 C13.4 24.6 18.4 20.4 24.6 18 C27.6 16.8 29.6 15.2 30.8 12.6" fill="none" stroke="url(#nyGold)" stroke-width="3.4" stroke-linecap="butt" stroke-dasharray="1.6 3.2"/>
      <path ${soft('d="M29.2 12.4 L34 9.2 L34.8 15 Z"')} fill="url(#nyGold)"/>
      ${sparkle(33.4, 7.4, 1.8, '#FFF4C2')}
      ${khi(7.2, 28.8, 1.2, 1.6, 0.6)}
    `,
  },
  {
    id: 'ny_newyear',
    pack: 'new_year',
    label: 'New Year',
    type: 'badge',
    style: 'resin',
    svg: `
      <rect ${soft('x="4" y="8.5" width="32" height="23" rx="7"')} fill="url(#nyGold)"/>
      <rect x="6.2" y="10.6" width="27.6" height="7.2" rx="3.6" fill="#fff" opacity=".28"/>
      <text x="20" y="19.4" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="6.4" fill="#3A2A06">NEW</text>
      <text x="20" y="27.4" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="6.4" fill="#3A2A06">YEAR</text>
      ${sparkle(32.2, 12.6, 1.8, '#FFF4C2')}
      ${sparkle(7.8, 26.4, 1.4, '#FFC2D0')}
      ${khi(8.4, 13, 2.6, 1.2, 0.6)}
    `,
  },
  {
    id: 'ny_happynewyear',
    pack: 'new_year',
    label: 'Happy New Year',
    type: 'word',
    style: 'resin',
    svg: `
      <rect ${soft('x="2" y="10.4" width="36" height="22.6" rx="5"')} fill="url(#nyNavy)"/>
      <rect x="3.4" y="11.8" width="33.2" height="19.8" rx="4" fill="none" stroke="url(#nyGold)" stroke-width=".8"/>
      <rect x="4.8" y="12.6" width="30.4" height="6.4" rx="3.2" fill="#fff" opacity=".08"/>
      ${(() => {
        const palette = ['#FFE08A', '#FFC2D0', '#9AEEE2', '#D3C2F5', '#F4857C', '#FFFCF3'];
        const rows = [
          { text: 'HAPPY', y: 20.8, size: 6.8, len: 4.8, widths: Array(5).fill(5.4) },
          {
            text: 'NEW YEAR',
            y: 29.8,
            size: 4.8,
            len: 3.3,
            widths: [3.9, 3.9, 3.9, 2.6, 3.9, 3.9, 3.9, 3.9],
          },
        ];
        let n = 0;
        return rows
          .flatMap((row) => {
            let cursor = 20 - row.widths.reduce((sum, width) => sum + width, 0) / 2;
            return [...row.text].map((ch, i) => {
              const center = cursor + row.widths[i] / 2;
              cursor += row.widths[i];
              if (ch === ' ') return '';
              const fill = palette[n++ % palette.length];
              return `<text x="${center.toFixed(1)}" y="${row.y}" text-anchor="middle" textLength="${row.len}" lengthAdjust="spacingAndGlyphs" font-family="system-ui, sans-serif" font-weight="900" font-size="${row.size}" fill="${fill}">${ch}</text>`;
            });
          })
          .join('\n      ');
      })()}
      ${sparkle(33.8, 8.4, 1.8, '#FFF4C2')}
      ${sparkle(6, 34.4, 1.4, '#FFC2D0')}
      ${khi(7, 14.4, 2.4, 1.1, 0.4)}
    `,
  },

  // --- Matchday ------------------------------------------------------------
  {
    id: 'fb_ball',
    pack: 'football',
    label: 'Football',
    type: 'object',
    style: 'resin',
    svg: `
      <circle ${soft('cx="20" cy="20" r="14.2"')} fill="url(#fbLeather)"/>
      ${[0, 1, 2, 3, 4].map((i) => {
        const a = ((-90 + i * 72) * Math.PI) / 180;
        const x1 = 20 + Math.cos(a) * 5;
        const y1 = 20 + Math.sin(a) * 5;
        const x2 = 20 + Math.cos(a) * 10.6;
        const y2 = 20 + Math.sin(a) * 10.6;
        return `<path d="M${x1.toFixed(2)} ${y1.toFixed(2)} L${x2.toFixed(2)} ${y2.toFixed(2)}" stroke="rgba(62,66,72,.35)" stroke-width=".9"/>`;
      }).join('\n      ')}
      ${[0, 1, 2, 3, 4].map((i) => {
        const a = ((-90 + i * 72) * Math.PI) / 180;
        const x = 20 + Math.cos(a) * 10.8;
        const y = 20 + Math.sin(a) * 10.8;
        return pentagon(x, y, 3, -90 + i * 72 + 36, 'url(#fbCharcoal)');
      }).join('\n      ')}
      ${pentagon(20, 20, 5.2, -90, 'url(#fbCharcoal)')}
      ${khi(13.4, 12.8, 4.4, 3, 0.42)}
      <path d="M28.4 30.6 A14 14 0 0 0 33.6 22" fill="none" stroke="rgba(58,54,44,.24)" stroke-width="1.6" stroke-linecap="round"/>
    `,
  },
  {
    id: 'fb_jersey',
    pack: 'football',
    label: 'Team shirt',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M14.4 8.2 L7.8 12.6 L4.8 19.8 L10.6 22.6 V34 H29.4 V22.6 L35.2 19.8 L32.2 12.6 L25.6 8.2 Q23.2 11 20 11 Q16.8 11 14.4 8.2 Z"')} fill="url(#fbRoyal)"/>
      <path d="M4.8 19.8 L10.6 22.6 L10 24.8 L4 21.9 Z" fill="url(#fbYellow)"/>
      <path d="M35.2 19.8 L29.4 22.6 L30 24.8 L36 21.9 Z" fill="url(#fbYellow)"/>
      <path d="M15.8 8.5 Q20 12.6 24.2 8.5" fill="none" stroke="url(#fbYellow)" stroke-width="1.7" stroke-linecap="round"/>
      <rect ${soft('x="12.6" y="19.4" width="14.8" height="12.4"')} fill="url(#fbNavy)"/>
      <text x="20" y="28.9" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="9.6" fill="#F7D95A">12</text>
      <path d="M14.6 20.4 H25.4" stroke="rgba(255,255,255,.28)" stroke-width=".6"/>
      ${khi(12.2, 14.6, 2.6, 3.4, 0.32)}
      ${khi(17.4, 9.6, 1.4, 2.6, 0.3)}
    `,
  },
  {
    id: 'fb_whistle',
    pack: 'football',
    label: 'Whistle',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M21.8 14.4 C21.8 9.4 26.8 7.4 30.2 9.8" fill="none" stroke="url(#fbEnamel)" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="21.8" cy="16.2" r="1.8" fill="none" stroke="#C9D2D7" stroke-width="1.1"/>
      <rect ${soft('x="3.6" y="19.4" width="6.6" height="4.8" rx="1.7"')} fill="url(#fbCharcoal)"/>
      <rect ${soft('x="17.6" y="18.4" width="15.6" height="6" rx="3"')} fill="url(#fbSilver)"/>
      <path d="M20.4 19.8 H26.2" stroke="#7C878E" stroke-width="1.1" stroke-linecap="round"/>
      <circle ${soft('cx="14.2" cy="22" r="6.5"')} fill="url(#fbSilver)"/>
      <circle cx="14.2" cy="22" r="1.9" fill="#3A4048"/>
      <circle cx="13.7" cy="21.5" r=".6" fill="#7C878E"/>
      <path d="M9 24 A6.5 6.5 0 0 0 17.4 26.8" fill="none" stroke="rgba(110,122,130,.32)" stroke-width="1"/>
      ${khi(11.2, 18.6, 2.4, 1.5, 0.8)}
      ${khi(19.8, 19.8, 2.2, 0.8, 0.7)}
    `,
  },
  {
    id: 'fb_scarf',
    pack: 'football',
    label: 'Scarf',
    type: 'object',
    style: 'resin',
    svg: `
      <defs>
        <clipPath id="fbScarfClip2">
          <rect x="3.2" y="13.2" width="33.6" height="13.6" rx="6.8"/>
        </clipPath>
      </defs>
      <g transform="rotate(-26 20 20)">
        <rect ${soft('x="3.2" y="13.2" width="33.6" height="13.6" rx="6.8"')} fill="url(#fbLeather)"/>
        <g clip-path="url(#fbScarfClip2)">
          ${[5.4, 13.4, 21.4, 29.4]
            .map((x) => `<rect x="${x}" y="11" width="4.8" height="18" fill="url(#fbEnamel)"/>`)
            .join('')}
        </g>
        <rect x="3.2" y="13.2" width="33.6" height="13.6" rx="6.8" fill="url(#scSheen)" opacity=".38"/>
        <path d="M6.2 16.4 Q10 20 6.2 23.6 M36.4 16.2 Q32.8 20 36.4 23.8" fill="none" stroke="rgba(120,42,30,.22)" stroke-width=".8"/>
        ${[
          [3.4, 15.6],
          [3.4, 18.6],
          [3.4, 21.6],
          [3.4, 24.6],
        ]
          .map(([x, y]) => `<path d="M${x} ${y} L${x - 2.2} ${y + 0.8}" stroke="#EFE4CC" stroke-width="1.5" stroke-linecap="round"/>`)
          .join('')}
        ${[
          [36.6, 15.6],
          [36.6, 18.6],
          [36.6, 21.6],
          [36.6, 24.6],
        ]
          .map(([x, y]) => `<path d="M${x} ${y} L${x + 2.2} ${y - 0.8}" stroke="#EFE4CC" stroke-width="1.5" stroke-linecap="round"/>`)
          .join('')}
      </g>
      ${khi(14.2, 12.2, 3.6, 1.2, 0.35)}
    `,
  },
  {
    id: 'fb_foamfinger',
    pack: 'football',
    label: 'Foam finger',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="9" y="19.2" width="6" height="5.8" rx="2.8"')} fill="url(#fbRoyal)"/>
      <rect ${soft('x="15.2" y="5.2" width="5.6" height="14.4" rx="2.8"')} fill="url(#fbRoyal)"/>
      <rect ${soft('x="12.8" y="16" width="14.4" height="14.4" rx="2.6"')} fill="url(#fbRoyal)"/>
      <path d="M22.6 17.2 V24.6 M25.4 17.2 V24.6" stroke="rgba(20,34,90,.22)" stroke-width=".6"/>
      <path d="M24 25.6 V28.8" stroke="rgba(255,255,255,.18)" stroke-width=".8"/>
      <text x="23" y="27.6" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="6" fill="#FFFDF6">#1</text>
      <rect ${soft('x="11.6" y="29.4" width="16.8" height="5.4" rx="1.8"')} fill="url(#fbSilver)"/>
      <path d="M13.2 30.4 H26.8" stroke="#FFFFFF" stroke-width="1.2" opacity=".7"/>
      ${khi(17.4, 8.6, 1.5, 3.2, 0.45)}
      ${khi(10.6, 20.6, 1.6, 1.6, 0.35)}
    `,
  },
  {
    id: 'fb_ticket',
    pack: 'football',
    label: 'Match ticket',
    type: 'object',
    style: 'resin',
    svg: `
      <g transform="rotate(-7 20 20)">
        <rect ${soft('x="3.2" y="13.4" width="33.6" height="13.4" rx="2.2"')} fill="url(#fbCreamCard)"/>
        <path ${soft('d="M5.4 13.4 H9.8 V26.8 H5.4 Q3.2 26.8 3.2 24.6 V15.6 Q3.2 13.4 5.4 13.4 Z"')} fill="url(#fbGrass)"/>
        <path d="M9.8 13.4 V26.8" stroke="#B79355" stroke-width=".55" stroke-dasharray="1.3 1.2"/>
        <text x="18.4" y="18.5" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="2.6" letter-spacing=".15" fill="#5F4525">MATCH DAY</text>
        <text x="18.4" y="22.5" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="3.9" fill="#3F2A12">KICK-OFF</text>
        <text x="18.4" y="25.6" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="700" font-size="2.5" fill="#6B5233">3:00 PM</text>
        ${[27.6, 28.6, 29.5, 30.2, 31.1, 31.9]
          .map(
            (x, i) =>
              `<rect x="${x}" y="18.4" width="${i % 2 ? 0.5 : 0.28}" height="6.2" fill="#3B2D1E" opacity=".8"/>`,
          )
          .join('')}
        <path d="M4.4 14.6 H35.4" stroke="#FFFFFF" stroke-width=".8" opacity=".45"/>
        ${khi(24.6, 15.6, 4, .9, 0.35)}
      </g>
    `,
  },
  {
    id: 'fb_boot',
    pack: 'football',
    label: 'Football boot',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M5.2 29.4 H33.2 Q35.2 29.4 35.2 31.3 Q35.2 33.2 32.8 33.2 H7.8 Q5.4 33.2 5.2 31.2 Z"')} fill="url(#fbLime)"/>
      <path d="M5.6 32.3 H34.6" stroke="#5E9A10" stroke-width=".8" opacity=".45"/>
      ${[8.6, 13.6, 18.6, 23.6]
        .map((x) => `<rect x="${x}" y="33.2" width="2.6" height="1.6" rx=".6" fill="#8C9399"/>`)
        .join('')}
      <path ${soft('d="M5.6 29.5 Q5.8 25.6 9.6 24.6 L16.8 22.2 Q19.8 21.2 21.2 18.4 L23.4 14.4 Q24.8 12.2 27.4 12.2 H29 Q31.8 12.2 32.4 15 L33.9 23.6 Q34.4 26.2 34.4 29.5 Z"')} fill="url(#fbCharcoal)"/>
      <path d="M23.6 14.6 Q25 12.8 27.2 12.8 H29" fill="none" stroke="#0D0F13" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M24.6 13.6 Q25.6 12.6 27.2 12.6 H28.8" fill="none" stroke="#5A6470" stroke-width=".7" stroke-linecap="round"/>
      <path d="M11.4 24.9 L13.2 22.9 M13.7 23.9 L15.5 21.9 M16 22.9 L17.8 20.9 M18.2 21.7 L20 19.9 M20.4 20.4 L22.1 18.7" stroke="#FFFFFF" stroke-width="1" stroke-linecap="round" opacity=".92"/>
      <path d="M6.6 28.2 Q7.4 25.9 10 25.3" fill="none" stroke="#7C858F" stroke-width="1.1" stroke-linecap="round" opacity=".55"/>
      <path d="M32.4 18.4 Q33.6 20.6 33.8 23.4 L34.1 27.4 L32.2 26.6 Z" fill="url(#fbLime)" opacity=".92"/>
      ${khi(9.4, 22.4, 2, 3.2, 0.22)}
    `,
  },
  {
    id: 'fb_trophy',
    pack: 'football',
    label: 'Trophy',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M12.2 9.4 C6.4 9.4 6.4 17.4 12.2 17.4 M27.8 9.4 C33.6 9.4 33.6 17.4 27.8 17.4" fill="none" stroke="url(#scGold)" stroke-width="2.6" stroke-linecap="round"/>
      <rect ${soft('x="10.6" y="5.4" width="18.8" height="3.6" rx="1.7"')} fill="url(#scGold)"/>
      <path ${soft('d="M11.6 7.6 H28.4 V14.2 Q28.4 22.2 20 22.2 Q11.6 22.2 11.6 14.2 Z"')} fill="url(#scGold)"/>
      <path d="M12.8 9.2 H28.2" stroke="#FFF6C4" stroke-width=".8" opacity=".55"/>
      <rect x="18" y="22" width="4" height="5.8" fill="url(#scGold)"/>
      <ellipse cx="20" cy="24.6" rx="2.7" ry="1.1" fill="#F7DF8E" opacity=".55"/>
      <rect ${soft('x="13.4" y="27.2" width="13.2" height="2.6" rx=".8"')} fill="url(#scGold)"/>
      <rect ${soft('x="11.4" y="29.6" width="17.2" height="4" rx="1.2"')} fill="url(#scGold)"/>
      <path d="M12.6 30.6 H27.4" stroke="#FFF6C4" stroke-width=".7" opacity=".5"/>
      ${star5(20, 14.2, 4.2, 1.9, '#FFF6C4')}
      ${khi(15.2, 10.2, 2.4, 1.4, 0.7)}
      ${khi(13, 30.8, 2, .8, 0.5)}
    `,
  },
  {
    id: 'fb_cap',
    pack: 'football',
    label: 'Team cap',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M10.4 24.4 Q10.4 12 20 12 Q29.6 12 29.6 24.4 Z"')} fill="url(#fbEnamel)"/>
      <path ${soft('d="M10 24.2 Q5.2 24.4 4.4 27.6 Q11 30.2 20.4 28.8 L29.6 24.2 Z"')} fill="#C8392F"/>
      <path d="M5.6 26.7 Q11.2 28.4 19.8 27.6" fill="none" stroke="#F26B5E" stroke-width=".9" opacity=".6" stroke-linecap="round"/>
      <circle ${soft('cx="20" cy="11.4" r="1.7"')} fill="#A3241B"/>
      <path d="M20 12 V24.4 M14.4 13.4 Q13.4 19 13.4 24.4 M25.6 13.4 Q26.6 19 26.6 24.4" stroke="rgba(255,255,255,.28)" stroke-width=".7"/>
      <circle ${soft('cx="16.8" cy="19.6" r="3.4"')} fill="#FFFDF6"/>
      ${star5(16.8, 19.6, 2.3, 1, '#2B2620')}
      ${khi(13.8, 14.8, 2.2, 2.6, 0.35)}
    `,
  },
  {
    id: 'fb_pennant',
    pack: 'football',
    label: 'Pennant',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="6.2" y="5.2" width="2" height="30" rx="1"')} fill="url(#fbYellow)"/>
      <circle ${soft('cx="7.2" cy="4.4" r="1.7"')} fill="url(#fbYellow)"/>
      <path ${soft('d="M9.2 8.6 L35.6 13.8 L9.2 23.8 Z"')} fill="url(#fbGrass)"/>
      <path d="M9.2 8.6 L13.4 9.5 V23 L9.2 23.8 Z" fill="#FFFDF6" opacity=".95"/>
      <text x="21" y="17.6" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="3.2" fill="#FFFDF6">GO TEAM</text>
      <path d="M9.2 8.6 L35.6 13.8" stroke="#2C6B2B" stroke-width=".6" opacity=".45"/>
      ${khi(11.2, 12.4, 1.3, 4.4, 0.3)}
    `,
  },

  // --- Lunar New Year ------------------------------------------------------
  {
    id: 'ln_envelope',
    pack: 'lunar_new_year',
    label: 'Red envelope',
    type: 'object',
    style: 'resin',
    svg: `
      <g transform="rotate(-16 14 20)">
        <rect ${soft('x="4.6" y="5.6" width="18.4" height="27.4" rx="2.4"')} fill="#931812"/>
        <path ${soft('d="M4.6 8.4 C7.8 11 10.6 12 13.8 12 C17 12 19.8 11 23 8.4 V5.6 H4.6 Z"')} fill="#6E110D"/>
        <rect x="4.6" y="27.2" width="18.4" height="5.8" rx="1.8" fill="url(#lnGold)" opacity=".85"/>
      </g>
      <g transform="rotate(7 26 24)">
        <rect ${soft('x="15.4" y="4.6" width="21" height="29.4" rx="2.8"')} fill="url(#lnRed)"/>
        <path ${soft('d="M15.4 9.4 C18.6 12.4 21.8 13.6 25.9 13.6 C30 13.6 33.2 12.4 36.4 9.4 V4.6 H15.4 Z"')} fill="#B5221B"/>
        <path d="M15.4 9.4 C18.6 12.4 21.8 13.6 25.9 13.6 C30 13.6 33.2 12.4 36.4 9.4" fill="none" stroke="#7A1310" stroke-width=".8" opacity=".7"/>
        <rect ${soft('x="15.4" y="26.8" width="21" height="7.2" rx="1.8"')} fill="url(#lnGold)"/>
        <path d="M17.4 29 H34.4" stroke="#FFF6CC" stroke-width=".8" opacity=".55" stroke-linecap="round"/>
        <circle ${soft('cx="25.9" cy="19.4" r="5.2"')} fill="url(#lnGold)"/>
        <circle cx="25.9" cy="19.4" r="3.2" fill="none" stroke="#9C6E18" stroke-width=".7" opacity=".55"/>
        <rect x="24.1" y="17.6" width="3.6" height="3.6" rx=".5" fill="#A61E18" transform="rotate(45 25.9 19.4)"/>
        ${khi(20.6, 7.6, 3.4, 1.2, 0.5)}
      </g>
    `,
  },
  {
    id: 'ln_lion',
    pack: 'lunar_new_year',
    label: 'Lion dance head',
    type: 'object',
    style: 'resin',
    svg: `
      ${burst(20, 19.8, 18, 17.8, 13.8, 'url(#lnGold)')}
      <circle ${soft('cx="20" cy="20" r="13.4"')} fill="url(#lnCream)"/>
      <path ${soft('d="M8.6 28 C10.6 33 14.8 35.4 20 35.4 C25.2 35.4 29.4 33 31.4 28 C27.6 30 23.8 30.8 20 30.8 C16.2 30.8 12.4 30 8.6 28 Z"')} fill="url(#lnCream)"/>
      <circle ${soft('cx="20" cy="19.8" r="11.2"')} fill="url(#lnRed)"/>
      <circle ${soft('cx="20" cy="7.8" r="2.5"')} fill="url(#lnGold)"/>
      <circle cx="20" cy="7.8" r="1.4" fill="#E8C15E"/>
      <ellipse ${soft('cx="15" cy="18.6" rx="3.5" ry="4.4"')} fill="#FFFDF6"/>
      <ellipse ${soft('cx="25" cy="18.6" rx="3.5" ry="4.4"')} fill="#FFFDF6"/>
      <circle cx="15.2" cy="19.4" r="1.9" fill="#2B1B12"/>
      <circle cx="24.8" cy="19.4" r="1.9" fill="#2B1B12"/>
      <circle cx="14.6" cy="18.6" r=".7" fill="#fff"/>
      <circle cx="24.2" cy="18.6" r=".7" fill="#fff"/>
      <path d="M11.8 13.2 Q15 11.8 18.2 13" fill="none" stroke="url(#lnGold)" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M21.8 13 Q25 11.8 28.2 13.2" fill="none" stroke="url(#lnGold)" stroke-width="1.5" stroke-linecap="round"/>
      <ellipse ${soft('cx="20" cy="23.8" rx="4.4" ry="3.2"')} fill="#8E1712"/>
      <path ${soft('d="M16.4 25.6 C17.4 28.2 18.6 29.4 20 29.4 C21.4 29.4 22.6 28.2 23.6 25.6 Z"')} fill="#FFFDF6"/>
      <path d="M20 27 V29" stroke="#8E2A22" stroke-width=".8" stroke-linecap="round"/>
      <path d="M14.6 30.6 L16.4 33 L18 30.6 Z" fill="#FFFDF6" stroke="#8E2A22" stroke-width=".5"/>
      <path d="M22 30.6 L23.6 33 L25.4 30.6 Z" fill="#FFFDF6" stroke="#8E2A22" stroke-width=".5"/>
      <circle ${soft('cx="7.8" cy="20.4" r="2.6"')} fill="url(#lnGold)"/>
      <circle ${soft('cx="32.2" cy="20.4" r="2.6"')} fill="url(#lnGold)"/>
      <path d="M7.8 23.4 V27.4 M32.2 23.4 V27.4" stroke="#C0271F" stroke-width="1.5" stroke-linecap="round"/>
      ${khi(14.6, 14.4, 2.2, 1.3, 0.4)}
    `,
  },
  {
    id: 'ln_oranges',
    pack: 'lunar_new_year',
    label: 'Mandarin oranges',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M14.8 15 C18.8 13 22.6 15.2 22.2 18.8 C18.4 20.2 15.4 18.2 14.8 15 Z"')} fill="url(#lnJade)"/>
      <path ${soft('d="M26.2 18 C29.4 16.4 32.6 18.4 32.2 21.4 C29 22.4 26.6 21 26.2 18 Z"')} fill="url(#lnJade)"/>
      <rect x="14.1" y="13.2" width="1.4" height="2.6" rx=".7" fill="#6B4A2A"/>
      <rect x="25.5" y="16.4" width="1.2" height="2.4" rx=".6" fill="#6B4A2A"/>
      <circle ${soft('cx="14.8" cy="24.4" r="8.2"')} fill="url(#lnOrangeRadial)"/>
      <circle ${soft('cx="26.2" cy="26" r="7.2"')} fill="url(#lnOrangeRadial)"/>
      <circle cx="11" cy="21.6" r=".6" fill="#B85A08" opacity=".45"/>
      <circle cx="17.4" cy="20.4" r=".5" fill="#B85A08" opacity=".4"/>
      <circle cx="14" cy="28.6" r=".5" fill="#B85A08" opacity=".35"/>
      <circle cx="23" cy="22.8" r=".5" fill="#B85A08" opacity=".4"/>
      <circle cx="29.4" cy="28.4" r=".5" fill="#B85A08" opacity=".35"/>
      ${khi(10.6, 20.4, 2.4, 3.2, 0.45)}
      ${khi(23.2, 22.6, 2, 2.6, 0.4)}
    `,
  },
  {
    id: 'ln_firecrackers',
    pack: 'lunar_new_year',
    label: 'Firecrackers',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M10.6 13 C9.2 9.2 11.8 6.4 15.6 7.2" fill="none" stroke="#8A6A3A" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M20 12.4 C19.4 9.2 20.4 6.8 22.4 5.4" fill="none" stroke="#8A6A3A" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M29.4 13 C30.8 9.2 28.2 6.4 24.4 7.2" fill="none" stroke="#8A6A3A" stroke-width="1.3" stroke-linecap="round"/>
      ${sparkle(22.4, 5, 3.2, 'url(#lnGold)')}
      <g transform="rotate(-7 12 24)">
        <rect ${soft('x="5.4" y="12.4" width="7" height="21.4" rx="2"')} fill="url(#lnRed)"/>
        <rect x="5.4" y="16.4" width="7" height="2.8" fill="url(#lnGold)"/>
        <rect x="5.4" y="24.8" width="7" height="2.8" fill="url(#lnGold)"/>
        <ellipse cx="8.9" cy="12.4" rx="3.5" ry="1.4" fill="#A61E18"/>
      </g>
      <g transform="rotate(7 28 24)">
        <rect ${soft('x="27.6" y="12.4" width="7" height="21.4" rx="2"')} fill="url(#lnRed)"/>
        <rect x="27.6" y="16.4" width="7" height="2.8" fill="url(#lnGold)"/>
        <rect x="27.6" y="24.8" width="7" height="2.8" fill="url(#lnGold)"/>
        <ellipse cx="31.1" cy="12.4" rx="3.5" ry="1.4" fill="#A61E18"/>
      </g>
      <rect ${soft('x="16.4" y="11.4" width="7.2" height="22.4" rx="2.1"')} fill="url(#lnRed)"/>
      <rect x="16.4" y="15.4" width="7.2" height="2.8" fill="url(#lnGold)"/>
      <rect x="16.4" y="24.2" width="7.2" height="2.8" fill="url(#lnGold)"/>
      <ellipse cx="20" cy="11.4" rx="3.6" ry="1.4" fill="#A61E18"/>
      <path ${soft('d="M20 18 L26.4 24.4 L20 30.8 L13.6 24.4 Z"')} fill="url(#lnGold)"/>
      <path d="M20 20.4 L24 24.4 L20 28.4 L16 24.4 Z" fill="#B5221B"/>
      <circle cx="20" cy="24.4" r="1.4" fill="#FFF6CC" opacity=".8"/>
      ${khi(18.2, 13.4, 1.4, .9, 0.5)}
      ${khi(7.6, 14.4, 1.4, .8, 0.45)}
      ${khi(29.8, 14.4, 1.4, .8, 0.45)}
    `,
  },
  {
    id: 'ln_dumplings',
    pack: 'lunar_new_year',
    label: 'Dumplings',
    type: 'object',
    style: 'resin',
    svg: `
      ${steam(20, 10.6)}
      <ellipse ${soft('cx="20" cy="29.4" rx="16.4" ry="4.6"')} fill="#E4CDA4"/>
      <path ${soft('d="M5 29.4 C5.2 23.4 8 19 12.2 19 C16.4 19 19.4 23.4 19.8 29.4 Z"')} fill="url(#lnCream)"/>
      <path d="M8.4 20.8 C9.2 23.2 9.2 25.8 8.8 28.6 M11 19.4 C12 22 12.2 25.2 12 28.8 M13.8 20.6 C13.2 23.2 13.2 25.8 13.6 28.8" fill="none" stroke="#C2A67A" stroke-width=".8" stroke-linecap="round"/>
      <path ${soft('d="M20.2 29.4 C20.4 23.2 23.2 18.8 27.8 18.8 C32.4 18.8 35.2 23.2 35.4 29.4 Z"')} fill="url(#lnCream)"/>
      <path d="M24 20.6 C24.8 23 24.8 25.8 24.4 28.8 M26.6 19.2 C27.6 22 27.8 25.2 27.6 28.8 M29.4 20.4 C28.8 23 28.8 25.8 29.2 28.8" fill="none" stroke="#C2A67A" stroke-width=".8" stroke-linecap="round"/>
      <path ${soft('d="M12.4 30 C12.6 23 15.6 17.8 20 17.8 C24.4 17.8 27.4 23 27.6 30 Z"')} fill="url(#lnCream)"/>
      <path d="M15.8 19.8 C16.6 22.6 16.8 25.8 16.4 29.4 M18.8 18.4 C19.8 21.6 20.2 25.4 20 29.6 M22.2 19.6 C21.6 22.6 21.6 25.8 22 29.4" fill="none" stroke="#C2A67A" stroke-width=".8" stroke-linecap="round"/>
      <ellipse ${soft('cx="20" cy="30.4" rx="16.4" ry="4.8"')} fill="url(#lnBamboo)"/>
      <ellipse cx="20" cy="30.2" rx="13.6" ry="3.4" fill="#EAD6AF" opacity=".55"/>
      <path ${soft('d="M3.6 30.4 C4 35.2 10.4 37.8 20 37.8 C29.6 37.8 36 35.2 36.4 30.4 Z"')} fill="#D3B789"/>
      <path d="M5.6 31.8 C9 34.6 14 36.2 20 36.2 C26 36.2 31 34.6 34.4 31.8" fill="none" stroke="#A98A5E" stroke-width=".8" opacity=".5"/>
      <path d="M4.4 30.8 C8.4 33 13.6 34 20 34 C26.4 34 31.6 33 35.6 30.8" fill="none" stroke="#8B6B3E" stroke-width=".7" opacity=".55"/>
      ${khi(15, 21.4, 2.2, 1, 0.45)}
      ${khi(8.4, 31.6, 2.6, 1.1, 0.3)}
    `,
  },
  {
    id: 'ln_fu',
    pack: 'lunar_new_year',
    label: 'Fu charm',
    type: 'badge',
    style: 'resin',
    svg: `
      <path ${soft('d="M20 3.2 L35.4 18.6 L20 34 L4.6 18.6 Z"')} fill="url(#lnGold)"/>
      <path ${soft('d="M20 6.2 L32.4 18.6 L20 31 L7.6 18.6 Z"')} fill="url(#lnRed)"/>
      <text x="20" y="24" text-anchor="middle" font-family="'PingFang SC','Hiragino Sans GB','Noto Sans CJK SC','Songti SC',serif" font-weight="700" font-size="11.6" fill="url(#lnGold)">福</text>
      <rect x="19.2" y="2.2" width="1.6" height="3" rx=".8" fill="url(#lnGold)"/>
      <circle ${soft('cx="20" cy="35.4" r="1.8"')} fill="url(#lnGold)"/>
      <path d="M18.8 37 L18.4 38.6 M20 37.2 V39 M21.2 37 L21.6 38.6" stroke="#C0271F" stroke-width="1" stroke-linecap="round"/>
      ${khi(12.6, 12.4, 2.6, 1.3, 0.4)}
    `,
  },
  {
    id: 'ln_ingot',
    pack: 'lunar_new_year',
    label: 'Gold ingot',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M3.2 25.6 C3.2 21.6 6.6 19.2 10.8 19.8 C13.8 20.2 16 22.2 20 22.2 C24 22.2 26.2 20.2 29.2 19.8 C33.4 19.2 36.8 21.6 36.8 25.6 C36.8 30.8 29.2 34.4 20 34.4 C10.8 34.4 3.2 30.8 3.2 25.6 Z"')} fill="url(#lnGold)"/>
      <path ${soft('d="M3.4 24 C2.2 20 4 16.6 7.6 15.4 C7.8 19 6.2 22.2 3.4 24 Z"')} fill="url(#lnGold)"/>
      <path ${soft('d="M36.6 24 C37.8 20 36 16.6 32.4 15.4 C32.2 19 33.8 22.2 36.6 24 Z"')} fill="url(#lnGold)"/>
      <ellipse ${soft('cx="20" cy="20" rx="8.2" ry="5.4"')} fill="url(#scGoldRadial)"/>
      <path d="M12.8 21.2 C15.4 24.2 24.6 24.2 27.2 21.2" fill="none" stroke="#9C6E18" stroke-width=".8" opacity=".5"/>
      <path d="M7.2 28 C11.4 31.2 28.6 31.2 32.8 28" fill="none" stroke="#FFF6CC" stroke-width=".8" opacity=".45" stroke-linecap="round"/>
      ${sparkle(7.4, 10.4, 3.2, 'url(#lnGold)')}
      ${sparkle(32.6, 10.4, 2.6, 'url(#lnGold)')}
      ${khi(15.4, 18.4, 2.8, 1.4, 0.55)}
      ${khi(7.2, 29.4, 1.8, .9, 0.35)}
    `,
  },
  {
    id: 'ln_goat',
    pack: 'lunar_new_year',
    label: 'Lucky goat',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="14.4" y="25.4" width="3" height="8.8" rx="1.4"')} fill="url(#lnCream)"/>
      <rect ${soft('x="17.8" y="25.8" width="3" height="8.4" rx="1.4"')} fill="url(#lnCream)"/>
      <rect ${soft('x="27.4" y="25.4" width="3" height="8.8" rx="1.4"')} fill="url(#lnCream)"/>
      <rect ${soft('x="30.8" y="25.8" width="3" height="8.4" rx="1.4"')} fill="url(#lnCream)"/>
      <rect x="14.2" y="32.6" width="3.4" height="2.1" rx=".8" fill="url(#lnGold)"/>
      <rect x="17.6" y="32.6" width="3.4" height="2.1" rx=".8" fill="url(#lnGold)"/>
      <rect x="27.2" y="32.6" width="3.4" height="2.1" rx=".8" fill="url(#lnGold)"/>
      <rect x="30.6" y="32.6" width="3.4" height="2.1" rx=".8" fill="url(#lnGold)"/>
      <path ${soft('d="M33 21.4 C36 21.8 37.2 24.6 35.4 26.6 C35.8 24.8 35.2 23.4 33.4 22.8 Z"')} fill="url(#lnCream)"/>
      <ellipse ${soft('cx="23.2" cy="23.4" rx="10.2" ry="5.9"')} fill="url(#lnCream)"/>
      <path ${soft('d="M10.4 11.6 C10 7.4 7.2 4.4 3.6 4.8 C6.8 5.8 8.4 8.2 8.6 11.4 Z"')} fill="url(#lnGold)"/>
      <path ${soft('d="M14.4 12.2 C15.4 8.6 13.8 5.4 10.8 4.6 C12.8 6.4 13 9.2 12 11.8 Z"')} fill="url(#lnGold)"/>
      <ellipse ${soft('cx="10.8" cy="16.6" rx="5.4" ry="4.8"')} fill="url(#lnCream)"/>
      <ellipse ${soft('cx="15.4" cy="14.8" rx="2.4" ry="1.4"')} fill="url(#lnCream)" transform="rotate(20 15.4 14.8)"/>
      <ellipse ${soft('cx="7.6" cy="18.8" rx="2.9" ry="2.2"')} fill="#F6DFD4"/>
      <circle cx="9.6" cy="15.8" r="1.2" fill="#2B1B12"/>
      <circle cx="9.3" cy="15.4" r=".4" fill="#fff"/>
      <ellipse cx="5.6" cy="18.4" rx="1.1" ry=".8" fill="#B5746A"/>
      <path d="M6.8 20 C7.8 20.8 9 21 10.2 20.6" fill="none" stroke="#B5746A" stroke-width=".7" stroke-linecap="round"/>
      <path ${soft('d="M8.2 20.6 L7.4 25.2 L10 21.8 Z"')} fill="url(#lnCream)"/>
      <path ${soft('d="M13 19.8 C15.4 22 18 22.8 21 22.6 L20.4 24.8 C17.4 25 14.6 23.8 12.2 21.6 Z"')} fill="#C0271F"/>
      <circle ${soft('cx="17.2" cy="24.4" r="1.6"')} fill="url(#lnGold)"/>
      ${sparkle(26.8, 21.6, 1.8, '#C0271F')}
      ${sparkle(23, 25.4, 1.4, '#C0271F')}
      ${khi(25.4, 19.6, 3, 1.2, 0.45)}
    `,
  },

  // --- Birthday ------------------------------------------------------------
  {
    id: 'bd_cake',
    pack: 'birthday',
    label: 'Birthday cake',
    type: 'object',
    style: 'resin',
    svg: `
      <ellipse ${soft('cx="20" cy="34.2" rx="15.6" ry="3.2"')} fill="url(#scWhite)"/>
      <rect ${soft('x="13.4" y="12.6" width="13.2" height="5.4" rx="2.2"')} fill="url(#bdCream)"/>
      <rect ${soft('x="12.2" y="9.6" width="15.6" height="4.4" rx="2.2"')} fill="url(#bdPink)"/>
      <rect x="15.2" y="4.2" width="2" height="5.8" rx="1" fill="url(#nyTeal)"/>
      <rect x="19" y="3.2" width="2" height="6.8" rx="1" fill="url(#scYellow)"/>
      <rect x="22.8" y="4.2" width="2" height="5.8" rx="1" fill="url(#bdMint)"/>
      <ellipse cx="16.2" cy="3.4" rx="1.05" ry="1.6" fill="url(#lnOrange)"/>
      <ellipse cx="20" cy="2.2" rx="1.05" ry="1.7" fill="url(#lnOrange)"/>
      <ellipse cx="23.8" cy="3.4" rx="1.05" ry="1.6" fill="url(#lnOrange)"/>
      <rect ${soft('x="8.4" y="21.4" width="23.2" height="11.8" rx="2.6"')} fill="url(#bdCream)"/>
      <rect ${soft('x="7.6" y="17.4" width="24.8" height="5.6" rx="2.8"')} fill="url(#bdPink)"/>
      <circle ${soft('cx="11.4" cy="23" r="1.8"')} fill="url(#bdPink)"/>
      <circle ${soft('cx="16.6" cy="23.6" r="1.5"')} fill="url(#bdPink)"/>
      <circle ${soft('cx="22" cy="23" r="1.7"')} fill="url(#bdPink)"/>
      <circle ${soft('cx="27.4" cy="23.2" r="1.4"')} fill="url(#bdPink)"/>
      <circle cx="10.6" cy="19.6" r=".6" fill="#FFFDF7"/>
      <circle cx="14.4" cy="20.2" r=".55" fill="#FFFDF7"/>
      <circle cx="19.4" cy="19.4" r=".6" fill="#FFFDF7"/>
      <circle cx="23.4" cy="20.2" r=".55" fill="#FFFDF7"/>
      <circle cx="27.6" cy="19.6" r=".6" fill="#FFFDF7"/>
      ${khi(10.4, 25.4, 2.4, 1.2, 0.4)}
    `,
  },
  {
    id: 'bd_pinata',
    pack: 'birthday',
    label: 'Piñata',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M22.6 3.6 C23.4 6.2 24.8 8 27.2 8.8" fill="none" stroke="#8A6A3A" stroke-width="1"/>
      <rect ${soft('x="12.4" y="27" width="3.8" height="6.6" rx="1.8"')} fill="url(#scYellow)"/>
      <rect ${soft('x="24.4" y="27" width="3.8" height="6.6" rx="1.8"')} fill="url(#scYellow)"/>
      <path ${soft('d="M8.6 16.4 C5.6 15.4 4.4 17.8 6.4 19.2"')} fill="url(#scYellow)"/>
      <circle ${soft('cx="30.2" cy="14.6" r="5.4"')} fill="url(#scYellow)"/>
      <path ${soft('d="M28 10.2 L29.4 6.2 L32 9.4 Z"')} fill="url(#scYellow)"/>
      <circle cx="31.4" cy="13.6" r=".8" fill="#3A2A20"/>
      <circle cx="33.2" cy="16.2" r=".7" fill="#C46A0A" opacity=".7"/>
      <rect ${soft('x="7.6" y="13.4" width="25.6" height="15.4" rx="7.2"')} fill="url(#scYellow)"/>
      <clipPath id="bdPinataBody">
        <rect x="7.6" y="13.4" width="25.6" height="15.4" rx="7.2"/>
      </clipPath>
      <g clip-path="url(#bdPinataBody)">
        <rect x="6" y="16.4" width="29" height="3.2" fill="#2A9D8F"/>
        <rect x="6" y="20.4" width="29" height="3.2" fill="#E86A8A"/>
        <rect x="6" y="24.4" width="29" height="3.2" fill="#8468BD"/>
      </g>
      <path d="M10.4 27.4 L12.4 30.6 L14.4 27.4 Z" fill="#E86A8A"/>
      <path d="M17 27.4 L19 30.6 L21 27.4 Z" fill="#2A9D8F"/>
      <path d="M23.6 27.4 L25.6 30.6 L27.6 27.4 Z" fill="#8468BD"/>
      ${khi(12.6, 18, 2.6, 1.2, 0.4)}
    `,
  },
  {
    id: 'bd_bunting',
    pack: 'birthday',
    label: 'Bunting',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M2.6 8.6 C10 12.8 30 12.8 37.4 8.6" fill="none" stroke="#8A6A3A" stroke-width="1.1" stroke-linecap="round"/>
      <path ${soft('d="M4.8 9.8 L10.8 10.4 L7.4 18.4 Z"')} fill="url(#bdPink)"/>
      <path ${soft('d="M11.4 10.8 L17.4 11 L14.2 19.4 Z"')} fill="url(#bdMint)"/>
      <path ${soft('d="M18 11 L24 11 L20.8 19.4 Z"')} fill="url(#scYellow)"/>
      <path ${soft('d="M24.6 11 L30.6 10.8 L27.6 19 Z"')} fill="url(#nyTeal)"/>
      <path ${soft('d="M31.2 10.4 L37.2 9.8 L34 17.6 Z"')} fill="url(#nyPurple)"/>
      <path d="M7.4 11.4 L7.4 16" stroke="#fff" stroke-width=".7" opacity=".45"/>
      <path d="M20.8 11.8 L20.8 16.2" stroke="#fff" stroke-width=".7" opacity=".45"/>
      ${khi(13.6, 12.2, 1.2, .8, 0.4)}
    `,
  },
  {
    id: 'bd_cones',
    pack: 'birthday',
    label: 'Ice-cream cone',
    type: 'object',
    style: 'resin',
    svg: `
      <circle ${soft('cx="24.2" cy="14.6" r="7.6"')} fill="url(#bdMint)"/>
      <path ${soft('d="M11.2 18.4 H28.8 L21.6 34.2 C21 35.4 19 35.4 18.4 34.2 Z"')} fill="url(#bdChoco)"/>
      <path d="M15.2 21.4 H24.8 M16.4 24.6 H23.6 M17.6 27.8 H22.4" stroke="#8A5A28" stroke-width=".75" opacity=".45"/>
      <circle ${soft('cx="19.4" cy="14.2" r="8.8"')} fill="url(#bdPink)"/>
      <path d="M12.6 15.4 C14.4 17.8 17 16.6 18.4 18.6" fill="none" stroke="#FFFDF7" stroke-width="1.2" stroke-linecap="round" opacity=".5"/>
      <path d="M22 9.4 L23.4 11.4" stroke="#2A9D8F" stroke-width="1.1" stroke-linecap="round"/>
      <path d="M16 9 L16.6 11.4" stroke="#3B8FD6" stroke-width="1.1" stroke-linecap="round"/>
      <path d="M24.4 14.4 L26.4 15.4" stroke="#F2D24B" stroke-width="1.1" stroke-linecap="round"/>
      <circle ${soft('cx="19.4" cy="5.2" r="2.2"')} fill="url(#scRed)"/>
      <path d="M19.4 3.8 C20 2.2 21.4 1.6 22.6 2" fill="none" stroke="#4F9A44" stroke-width=".9" stroke-linecap="round"/>
      ${khi(14.6, 10.6, 2.4, 1.6, 0.45)}
    `,
  },
  {
    id: 'bd_lollipop',
    pack: 'birthday',
    label: 'Lollipop',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="18.7" y="20.2" width="2.6" height="15" rx="1.3"')} fill="url(#scWhite)"/>
      <circle ${soft('cx="20" cy="15.2" r="10.6"')} fill="url(#bdPink)"/>
      <path d="M20 15.2 C20 12.2 24.2 12.4 24 16.4 C23.8 20.6 16.6 20.8 16 15 C15.4 9.2 24.8 8.6 26.8 13.4" fill="none" stroke="#FFFDF7" stroke-width="1.7" stroke-linecap="round" opacity=".92"/>
      <circle ${soft('cx="20" cy="15.2" r="2.2"')} fill="#FFFDF7" opacity=".9"/>
      ${khi(14.2, 10.2, 2.6, 1.6, 0.5)}
      ${khi(21.4, 22.4, 1, 2.6, 0.35)}
    `,
  },
  {
    id: 'bd_donut',
    pack: 'birthday',
    label: 'Sprinkle doughnut',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M20 4.6 A15.4 15.4 0 1 0 20 35.4 A15.4 15.4 0 1 0 20 4.6 Z M20 14.8 A5.2 5.2 0 1 1 20 25.2 A5.2 5.2 0 1 1 20 14.8 Z"')} fill="url(#bdChoco)" fill-rule="evenodd"/>
      <path ${soft('d="M20 6.6 A13.4 13.4 0 1 0 20 33.4 A13.4 13.4 0 1 0 20 6.6 Z M20 15 A5.4 5.4 0 1 1 20 25 A5.4 5.4 0 1 1 20 15 Z"')} fill="url(#bdPink)" fill-rule="evenodd"/>
      <path d="M14 9.4 L15 11.4" stroke="#FFFDF7" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M22.4 8.6 L23.8 10.2" stroke="#2A9D8F" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M28 13.4 L29.6 14.8" stroke="#F2D24B" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M27.4 22.4 L29.4 22.8" stroke="#3B8FD6" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M13.4 24 L14.8 25.6" stroke="#8468BD" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M18.6 30.6 L20 31.6" stroke="#FFFDF7" stroke-width="1.3" stroke-linecap="round"/>
      ${khi(12.4, 12.6, 2.8, 1.6, 0.45)}
    `,
  },
  {
    id: 'bd_goodybag',
    pack: 'birthday',
    label: 'Goody bag',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M15.4 14.4 C15.4 9.4 24.6 9.4 24.6 14.4" fill="none" stroke="rgba(70,45,20,.38)" stroke-width="2.6"/>
      <path d="M15.4 14.4 C15.4 9.4 24.6 9.4 24.6 14.4" fill="none" stroke="url(#bdLilac)" stroke-width="1.9"/>
      <path ${soft('d="M11.6 13.4 H28.4 L30.4 31.8 C30.6 33.6 29.4 34.8 27.6 34.8 H12.4 C10.6 34.8 9.4 33.6 9.6 31.8 Z"')} fill="url(#bdLilac)"/>
      <rect x="11.6" y="13.4" width="16.8" height="2.6" fill="#fff" opacity=".28"/>
      ${star5(20, 23.6, 5.4, 2.3, 'url(#scGold)')}
      ${khi(13.2, 18.4, 2, 3.4, 0.4)}
    `,
  },
  {
    id: 'bd_invite',
    pack: 'birthday',
    label: 'Party invite',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="5.6" y="13.4" width="28.8" height="18.4" rx="2.6"')} fill="#D9536F"/>
      <rect ${soft('x="8.8" y="6" width="22.4" height="18" rx="2"')} fill="#FFF6FA"/>
      <text x="20" y="14.6" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="4.6" fill="#C9506E">PARTY</text>
      <path ${soft('d="M13.4 17.4 C13.4 15.6 15.2 15.6 16.2 16.6 C17.2 15.6 19 15.6 19 17.4 C19 19 16.2 20.6 16.2 20.6 C16.2 20.6 13.4 19 13.4 17.4 Z"')} fill="#F2A9BE"/>
      <path d="M22.4 17.6 H27.4 M22.4 20.4 H26" stroke="#E3AEBE" stroke-width=".8" stroke-linecap="round"/>
      <path d="M5.6 15.4 L20 24.6 L34.4 15.4" fill="none" stroke="#FFF6FA" stroke-width="1.1" opacity=".65"/>
      ${khi(8.6, 30, 2.4, 1, 0.35)}
    `,
  },
  {
    id: 'bd_badge',
    pack: 'birthday',
    label: "It's my birthday",
    type: 'badge',
    style: 'resin',
    svg: `
      <circle ${soft('cx="20" cy="20" r="15.4"')} fill="url(#bdMint)"/>
      <circle cx="20" cy="20" r="12.6" fill="none" stroke="rgba(255,253,247,.55)" stroke-width=".9"/>
      <text x="20" y="17.2" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="3.8" fill="#1F4A3A">IT'S MY</text>
      <text x="20" y="23.6" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="4.8" fill="#1F4A3A">BIRTHDAY</text>
      <path d="M13.4 26.6 L26.6 26.6" stroke="rgba(255,253,247,.5)" stroke-width=".8"/>
      ${khi(13.6, 12.4, 2.6, 1.6, 0.45)}
    `,
  },
  {
    id: 'bd_wish',
    pack: 'birthday',
    label: 'Make a wish',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M9.6 7.4 H24.6 L31.6 14.4 V31.6 C31.6 33.2 30.4 34.4 28.8 34.4 H9.6 C8 34.4 6.8 33.2 6.8 31.6 V10.2 C6.8 8.6 8 7.4 9.6 7.4 Z"')} fill="url(#ktCardboard)"/>
      <circle cx="27.4" cy="12" r="1.3" fill="#FFFDF7"/>
      <path d="M27.4 10.6 C29 7.8 32.6 7.8 34.2 9.6" fill="none" stroke="#8A6A3A" stroke-width=".9" stroke-linecap="round"/>
      <text x="19" y="19.8" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="4.8" fill="#5A3B22">make a</text>
      <text x="19" y="28.4" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="7" fill="#5A3B22">WISH</text>
      ${khi(10, 10.4, 2, 1, 0.35)}
    `,
  },

  // --- School days ---------------------------------------------------------
  {
    id: 'sd_backpack',
    pack: 'school_days',
    label: 'Backpack',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M13 12 C10.6 16 10.6 21 11.8 25" fill="none" stroke="rgba(70,45,20,.38)" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M27 12 C29.4 16 29.4 21 28.2 25" fill="none" stroke="rgba(70,45,20,.38)" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M17 11.4 C17 7.8 23 7.8 23 11.4" fill="none" stroke="rgba(70,45,20,.38)" stroke-width="2.4"/>
      <path d="M17 11.4 C17 7.8 23 7.8 23 11.4" fill="none" stroke="url(#sdNavy)" stroke-width="1.8"/>
      <rect ${soft('x="9" y="11.8" width="22" height="22.4" rx="6"')} fill="url(#sdNavy)"/>
      <path ${soft('d="M9 18.6 C9 15 11.6 12.4 15.2 12.4 H24.8 C28.4 12.4 31 15 31 18.6 V21.4 H9 Z"')} fill="#3D5FA6"/>
      <rect ${soft('x="12.6" y="22.8" width="14.8" height="8.4" rx="3"')} fill="url(#scBlue)"/>
      <path d="M11.8 21.6 H28.2" stroke="#F2D24B" stroke-width="1" opacity=".85" stroke-linecap="round"/>
      <rect x="18.4" y="16.8" width="3.2" height="2.8" rx=".8" fill="url(#scGold)"/>
      ${khi(12.6, 15.4, 2, 2.4, 0.32)}
    `,
  },
  {
    id: 'sd_pencil',
    pack: 'school_days',
    label: 'Pencil',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="15.4" y="9.4" width="9.2" height="20.6"')} fill="url(#scYellow)"/>
      <path ${soft('d="M15.4 29.8 H24.6 L20 36 Z"')} fill="url(#sdWood)"/>
      <path ${soft('d="M18.6 34.6 H21.4 L20 36 Z"')} fill="#3A3733"/>
      <rect x="15.4" y="9.4" width="9.2" height="2.4" fill="url(#scSteel)"/>
      <rect ${soft('x="15.4" y="4.8" width="9.2" height="4.8" rx="1.8"')} fill="url(#bdPink)"/>
      <rect x="17.4" y="11.8" width="1.5" height="17.4" fill="#FFFDF7" opacity=".32"/>
      <rect x="21.6" y="11.8" width="1.1" height="17.4" fill="#8A5A28" opacity=".18"/>
      ${khi(16.8, 6.6, 1.6, 1, 0.5)}
    `,
  },
  {
    id: 'sd_apple',
    pack: 'school_days',
    label: 'Apple',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M20 10.8 C20 7.4 21.4 5.4 23.8 4.4" fill="none" stroke="#6B4A2A" stroke-width="1.7" stroke-linecap="round"/>
      <path ${soft('d="M22.6 8.6 C25.6 5.2 30.4 5.6 31.4 8.6 C28.8 11.6 24.8 11.4 22.6 8.6 Z"')} fill="url(#dvLeaf)"/>
      <path ${soft('d="M20 11.6 C15.4 6.6 6.6 9.4 7.4 18.2 C8.2 26.8 14 33.6 20 33.6 C26 33.6 31.8 26.8 32.6 18.2 C33.4 9.4 24.6 6.6 20 11.6 Z"')} fill="url(#scRed)"/>
      <path d="M20 12.4 C20 18.4 20 26 20 33" stroke="#8E2A22" stroke-width=".8" opacity=".22"/>
      ${khi(12.2, 15.4, 3, 4.2, 0.4)}
    `,
  },
  {
    id: 'sd_lunchbox',
    pack: 'school_days',
    label: 'Lunch box',
    type: 'object',
    style: 'resin',
    svg: `
      <path d="M15.4 12.6 C15.4 8.8 24.6 8.8 24.6 12.6" fill="none" stroke="rgba(70,45,20,.38)" stroke-width="2.6"/>
      <path d="M15.4 12.6 C15.4 8.8 24.6 8.8 24.6 12.6" fill="none" stroke="url(#scSteel)" stroke-width="1.8"/>
      <rect ${soft('x="6.6" y="12.4" width="26.8" height="19" rx="3.6"')} fill="url(#scRed)"/>
      <rect x="6.6" y="18.4" width="26.8" height="2.2" fill="#FFFDF7" opacity=".3"/>
      <rect ${soft('x="18.2" y="17.2" width="3.6" height="5" rx="1.2"')} fill="url(#scGold)"/>
      <text x="20" y="28.4" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="5" fill="#FFFDF7">LUNCH</text>
      ${khi(9.8, 15, 2.2, 1.4, 0.4)}
    `,
  },
  {
    id: 'sd_crayons',
    pack: 'school_days',
    label: 'Crayon box',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="9.4" y="7.6" width="2.8" height="12"')} fill="url(#bdPink)"/>
      <rect ${soft('x="13.8" y="6.4" width="2.8" height="13.2"')} fill="url(#scYellow)"/>
      <rect ${soft('x="18.2" y="7.8" width="2.8" height="11.8"')} fill="url(#bdMint)"/>
      <rect ${soft('x="22.6" y="6.6" width="2.8" height="13"')} fill="url(#nyPurple)"/>
      <rect ${soft('x="27" y="7.4" width="2.8" height="12.2"')} fill="url(#lnOrange)"/>
      <path d="M9.4 7.6 L10.8 4.2 L12.2 7.6 Z" fill="#E86A8A"/>
      <path d="M13.8 6.4 L15.2 3 L16.6 6.4 Z" fill="#F2D24B"/>
      <path d="M18.2 7.8 L19.6 4.4 L21 7.8 Z" fill="#7FD3B4"/>
      <path d="M22.6 6.6 L24 3.2 L25.4 6.6 Z" fill="#BFA2EE"/>
      <path d="M27 7.4 L28.4 4 L29.8 7.4 Z" fill="#F5A623"/>
      <path ${soft('d="M7.2 17 H32.8 V31.4 C32.8 33.2 31.4 34.6 29.6 34.6 H10.4 C8.6 34.6 7.2 33.2 7.2 31.4 Z"')} fill="url(#scBlue)"/>
      <rect x="7.2" y="23.4" width="25.6" height="5" fill="#FFFDF7" opacity=".85"/>
      <text x="20" y="27.4" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="3.8" fill="#1E5E9E">CRAYONS</text>
      ${khi(9.4, 19.4, 1.8, 2, 0.35)}
    `,
  },
  {
    id: 'sd_globe',
    pack: 'school_days',
    label: 'Globe',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M17.6 29.6 H22.4 L24.4 34.4 H15.6 Z"')} fill="url(#sdWood)"/>
      <ellipse ${soft('cx="20" cy="34.8" rx="5.4" ry="1.5"')} fill="url(#sdWood)"/>
      <circle ${soft('cx="20" cy="18.6" r="12.4"')} fill="url(#scBlue)"/>
      <clipPath id="sdGlobe">
        <circle cx="20" cy="18.6" r="12.4"/>
      </clipPath>
      <g clip-path="url(#sdGlobe)">
        <path d="M11.6 13.4 C14.2 10 18.4 10.8 19.8 13.6 C21.2 16.4 17.6 17.8 15.4 17.2 C13 16.6 10.6 15.8 11.6 13.4 Z" fill="url(#dvLeaf)"/>
        <path d="M22.6 20 C25.4 17.8 29.8 19.2 30.4 22.4 C31 25.6 27 27.6 24.2 26.6 C21.4 25.6 20.2 22.4 22.6 20 Z" fill="url(#dvLeaf)"/>
        <path d="M13.2 21.6 C15.4 20.6 17.2 22 16.8 24.2 C16.4 26.4 13.2 27 11.8 25 C10.6 23.2 11.4 22.2 13.2 21.6 Z" fill="url(#dvLeaf)"/>
      </g>
      <path d="M20 6.2 C14 9.6 14 27.6 20 31 C26 27.6 26 9.6 20 6.2 Z" fill="none" stroke="rgba(255,255,255,.45)" stroke-width=".9"/>
      <path d="M7.6 18.6 H32.4" stroke="rgba(255,255,255,.3)" stroke-width=".8"/>
      ${khi(13.2, 11.8, 2.6, 2.2, 0.45)}
    `,
  },
  {
    id: 'sd_calculator',
    pack: 'school_days',
    label: 'Calculator',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="8.4" y="6.2" width="23.2" height="27.8" rx="3.2"')} fill="url(#sdSlate)"/>
      <rect x="10.8" y="8.8" width="18.4" height="6.8" rx="1.4" fill="#B9D6C4"/>
      <text x="20" y="14" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="700" font-size="4.2" fill="#2E4A3A">12+8</text>
      ${[
        [11.6, 19.4],
        [15.8, 19.4],
        [20, 19.4],
        [24.2, 19.4],
        [28.4, 19.4],
        [11.6, 23.4],
        [15.8, 23.4],
        [20, 23.4],
        [24.2, 23.4],
        [28.4, 23.4],
        [11.6, 27.4],
        [15.8, 27.4],
        [20, 27.4],
        [24.2, 27.4],
        [28.4, 27.4],
        [11.6, 31.2],
        [15.8, 31.2],
        [20, 31.2],
        [24.2, 31.2],
      ]
        .map(([cx, cy], index) => (index === 14
          ? `<circle cx="${cx}" cy="${cy}" r="1.7" fill="url(#lnOrange)"/>`
          : `<circle cx="${cx}" cy="${cy}" r="1.5" fill="#C9D2D8"/>`))
        .join('')}
      <rect x="27.2" y="29.6" width="3" height="3.2" rx=".9" fill="url(#scGold)"/>
      ${khi(10.2, 9, 1.6, 1.2, 0.35)}
    `,
  },
  {
    id: 'sd_paint',
    pack: 'school_days',
    label: 'Paint palette',
    type: 'object',
    style: 'resin',
    svg: `
      <path ${soft('d="M20 6.2 C29.6 6.2 35.6 12.8 35.6 19.8 C35.6 25.2 31.4 28.6 26.4 28.6 C23.4 28.6 21.8 30.6 22.2 32.4 C22.6 34.2 20.8 35.6 18.2 35.6 C10.8 35.6 4.4 29.4 4.4 19.8 C4.4 12.2 10.8 6.2 20 6.2 Z"')} fill="url(#sdWood)"/>
      <ellipse cx="26.6" cy="23.8" rx="3.4" ry="2.4" fill="rgba(70,45,20,.22)"/>
      <circle ${soft('cx="11" cy="13" r="2.8"')} fill="url(#scRed)"/>
      <circle ${soft('cx="18.6" cy="10.2" r="2.5"')} fill="url(#scBlue)"/>
      <circle ${soft('cx="26.4" cy="13" r="2.5"')} fill="url(#scYellow)"/>
      <circle ${soft('cx="11.2" cy="21" r="2.3"')} fill="url(#dvLeaf)"/>
      <circle ${soft('cx="17.6" cy="24.4" r="2.2"')} fill="url(#nyPurple)"/>
      ${khi(9, 11.6, 2, 1.2, 0.35)}
    `,
  },
  {
    id: 'sd_aplus',
    pack: 'school_days',
    label: 'A+',
    type: 'badge',
    style: 'resin',
    svg: `
      <path ${soft('d="M8.4 5.2 H26.2 L32.6 11.6 V34.8 H8.4 Z"')} fill="url(#sdPaper)"/>
      <path ${soft('d="M26.2 5.2 V11.6 H32.6 Z"')} fill="#E6E4D8"/>
      <text x="19.6" y="24.6" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="12.4" fill="#D9564A">A+</text>
      <path d="M12 28.6 H27.6 M12 31.6 H23.4" stroke="#B9C0C6" stroke-width="1" stroke-linecap="round"/>
      ${khi(10.4, 7.8, 2, 1.4, 0.4)}
    `,
  },
  {
    id: 'sd_homework',
    pack: 'school_days',
    label: 'Homework',
    type: 'object',
    style: 'resin',
    svg: `
      <rect ${soft('x="7.4" y="5.4" width="25.2" height="29.2" rx="2.4"')} fill="#FFFDF7"/>
      <rect x="7.4" y="5.4" width="25.2" height="6.8" rx="2.4" fill="url(#scBlue)"/>
      <text x="20" y="10.2" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="3.7" fill="#FFFDF7">HOMEWORK</text>
      <path d="M12.4 17.4 H27.6 M12.4 21.4 H27.6 M12.4 25.4 H23.4" stroke="#C5CBD0" stroke-width="1" stroke-linecap="round"/>
      <path d="M12.4 29.4 H19.4" stroke="#C5CBD0" stroke-width="1" stroke-linecap="round"/>
      ${[9, 13.8, 18.6, 23.4, 28.2].map((cy) => `<circle ${soft(`cx="7.2" cy="${cy}" r="1.7"`)} fill="url(#scSteel)"/>`).join('')}
      <circle cx="14.4" cy="31.4" r=".9" fill="#F2D24B"/>
      ${khi(9.4, 7.4, 1.6, 1, 0.3)}
    `,
  },

];

// Every existing row is an object magnet for now. Ported resin art
// overrides style: 'resin' (and specific type) on its catalog entry.
export const MAGNETS = MAGNETS_ART.map((item) => ({
  type: 'object',
  style: 'cartoon',
  ...item,
}));
