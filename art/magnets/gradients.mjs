// Shared resin gradients (docs/agent-guide-resin-magnet.md §2.1).
// One light from the top-left; every magnet uses these materials.

export const GRADIENTS = `
<linearGradient id="scGold" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFF3B8"/><stop offset=".45" stop-color="#F2C443"/><stop offset="1" stop-color="#B8860B"/>
</linearGradient>
<radialGradient id="scGoldRadial" cx=".35" cy=".3" r=".85">
  <stop offset="0" stop-color="#FFF8D2"/><stop offset=".55" stop-color="#F2C443"/><stop offset="1" stop-color="#B8860B"/>
</radialGradient>
<linearGradient id="scGlass" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F2FBFF"/><stop offset=".45" stop-color="#BDDFF0"/><stop offset="1" stop-color="#7FAFC8"/>
</linearGradient>
<linearGradient id="scSteel" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F7F8F9"/><stop offset=".45" stop-color="#B9C0C6"/><stop offset="1" stop-color="#6F767D"/>
</linearGradient>
<linearGradient id="scBlue" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#A7D8FA"/><stop offset=".45" stop-color="#3B8FD6"/><stop offset="1" stop-color="#1E5E9E"/>
</linearGradient>
<linearGradient id="scBlueDeep" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#6EB8F0"/><stop offset=".5" stop-color="#2F80C9"/><stop offset="1" stop-color="#174B7E"/>
</linearGradient>
<linearGradient id="scRed" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFAAA0"/><stop offset=".5" stop-color="#D9564A"/><stop offset="1" stop-color="#8E2A22"/>
</linearGradient>
<linearGradient id="scGreen" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#B8F2BE"/><stop offset=".5" stop-color="#3BA55D"/><stop offset="1" stop-color="#1F6B3A"/>
</linearGradient>
<linearGradient id="scYellow" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFF7C4"/><stop offset=".5" stop-color="#F2D24B"/><stop offset="1" stop-color="#C9A227"/>
</linearGradient>
<radialGradient id="scYellowRadial" cx=".35" cy=".3" r=".85">
  <stop offset="0" stop-color="#FFFBDA"/><stop offset=".55" stop-color="#F4D84F"/><stop offset="1" stop-color="#C9A227"/>
</radialGradient>
<linearGradient id="scPurple" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#D8C2F7"/><stop offset=".5" stop-color="#8E6FD0"/><stop offset="1" stop-color="#5B3FA0"/>
</linearGradient>
<linearGradient id="scWhite" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#F3F1EA"/><stop offset="1" stop-color="#D8D5CC"/>
</linearGradient>
<linearGradient id="scPaper" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFDF7"/><stop offset="1" stop-color="#EFE5D3"/>
</linearGradient>
<linearGradient id="scNavy" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#7D93C4"/><stop offset=".5" stop-color="#3D5A98"/><stop offset="1" stop-color="#1F3566"/>
</linearGradient>
<linearGradient id="scPink" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFDCE7"/><stop offset=".5" stop-color="#E88AA0"/><stop offset="1" stop-color="#B95670"/>
</linearGradient>
<linearGradient id="scTeal" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#B8F4EC"/><stop offset=".5" stop-color="#2A9D8F"/><stop offset="1" stop-color="#16685F"/>
</linearGradient>

<!-- Star chart: struck coin, satin ribbon, velvet, pearl and enamel -->
<linearGradient id="scRibbonBlue" x1="0" y1="0" x2=".9" y2="1">
  <stop offset="0" stop-color="#AECEF4"/><stop offset=".5" stop-color="#6392CB"/><stop offset="1" stop-color="#3A6199"/>
</linearGradient>
<linearGradient id="scRibbonNavy" x1="0" y1="0" x2=".9" y2="1">
  <stop offset="0" stop-color="#4A689C"/><stop offset=".5" stop-color="#27406C"/><stop offset="1" stop-color="#131F38"/>
</linearGradient>
<linearGradient id="scSheen" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/>
  <stop offset=".65" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/>
</linearGradient>
<linearGradient id="scCoinRim" x1=".1" y1="0" x2=".85" y2="1">
  <stop offset="0" stop-color="#FFF6C0"/><stop offset=".35" stop-color="#EFC148"/><stop offset=".72" stop-color="#CE8F18"/><stop offset="1" stop-color="#8E5A08"/>
</linearGradient>
<radialGradient id="scCoinField" cx=".34" cy=".27" r=".8">
  <stop offset="0" stop-color="#FFF4A6"/><stop offset=".48" stop-color="#F1C145"/><stop offset=".82" stop-color="#D6971D"/><stop offset="1" stop-color="#B8740A"/>
</radialGradient>
<linearGradient id="scCoinStar" x1=".15" y1=".05" x2=".8" y2="1">
  <stop offset="0" stop-color="#FFFDEB"/><stop offset=".45" stop-color="#FCE7A4"/><stop offset="1" stop-color="#EFBA45"/>
</linearGradient>
<linearGradient id="scCrownGold" x1=".15" y1="0" x2=".85" y2="1">
  <stop offset="0" stop-color="#FFF6BC"/><stop offset=".28" stop-color="#FBDB6C"/><stop offset=".62" stop-color="#EBB733"/><stop offset="1" stop-color="#B87C0A"/>
</linearGradient>
<linearGradient id="scCrownBand" x1=".2" y1="0" x2=".8" y2="1">
  <stop offset="0" stop-color="#FCE9A0"/><stop offset=".45" stop-color="#E9B436"/><stop offset="1" stop-color="#AE730A"/>
</linearGradient>
<linearGradient id="scCrownShade" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#A96C08" stop-opacity="0"/><stop offset="1" stop-color="#A96C08" stop-opacity=".5"/>
</linearGradient>
<linearGradient id="scFur" x1=".2" y1="0" x2=".7" y2="1">
  <stop offset="0" stop-color="#FFFDF6"/><stop offset=".5" stop-color="#F7EDDC"/><stop offset="1" stop-color="#D8CBB2"/>
</linearGradient>
<linearGradient id="scVelvet" x1=".1" y1="0" x2=".9" y2="1">
  <stop offset="0" stop-color="#C6B0F0"/><stop offset=".45" stop-color="#8D6FCB"/><stop offset="1" stop-color="#4C317E"/>
</linearGradient>
<radialGradient id="scPearl" cx=".34" cy=".26" r=".8">
  <stop offset="0" stop-color="#FFFFFF"/><stop offset=".5" stop-color="#F7F3EB"/><stop offset=".82" stop-color="#DCD6CB"/><stop offset="1" stop-color="#B0ABA1"/>
</radialGradient>
<radialGradient id="scBallGold" cx=".34" cy=".26" r=".8">
  <stop offset="0" stop-color="#FFFDDA"/><stop offset=".4" stop-color="#F8D75F"/><stop offset=".78" stop-color="#E4A71F"/><stop offset="1" stop-color="#A76A0A"/>
</radialGradient>

<!-- Cute originals: pastel plush, satin ribbon, toy bread and lavender -->
<linearGradient id="cuPink" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFE2EE"/><stop offset=".5" stop-color="#F27CA6"/><stop offset="1" stop-color="#BC3F6D"/>
</linearGradient>
<linearGradient id="cuPinkDeep" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F7A8C0"/><stop offset=".5" stop-color="#D95F85"/><stop offset="1" stop-color="#93304F"/>
</linearGradient>
<radialGradient id="cuPinkRadial" cx=".35" cy=".3" r=".85">
  <stop offset="0" stop-color="#FFF2F6"/><stop offset=".55" stop-color="#F4BBC9"/><stop offset="1" stop-color="#D0879C"/>
</radialGradient>
<linearGradient id="cuCream" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFDF9"/><stop offset=".55" stop-color="#F9EEE8"/><stop offset="1" stop-color="#E4D0C8"/>
</linearGradient>
<linearGradient id="cuToast" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFE6A6"/><stop offset=".5" stop-color="#EAAE4F"/><stop offset="1" stop-color="#A96C1E"/>
</linearGradient>
<linearGradient id="cuStrawberry" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FF9E90"/><stop offset=".5" stop-color="#E4544A"/><stop offset="1" stop-color="#A32B27"/>
</linearGradient>
<linearGradient id="cuLav" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#E9DCFB"/><stop offset=".5" stop-color="#A886E6"/><stop offset="1" stop-color="#6545A6"/>
</linearGradient>
<linearGradient id="cuMint" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#D9F7E7"/><stop offset=".5" stop-color="#7BD0A7"/><stop offset="1" stop-color="#3F9C71"/>
</linearGradient>
<linearGradient id="ktCardboard" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#E6CDA5"/><stop offset=".5" stop-color="#C9A77A"/><stop offset="1" stop-color="#9C7648"/>
</linearGradient>
<linearGradient id="ktBurlap" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFF6E8"/><stop offset=".5" stop-color="#E8D3B0"/><stop offset="1" stop-color="#C6A87C"/>
</linearGradient>
<linearGradient id="ktBasket" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#D0965C"/><stop offset=".5" stop-color="#A66B3A"/><stop offset="1" stop-color="#6E421F"/>
</linearGradient>
<linearGradient id="ktBread" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFE7B5"/><stop offset=".5" stop-color="#D9A05A"/><stop offset="1" stop-color="#A86A2E"/>
</linearGradient>
<linearGradient id="ktShell" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFBF2"/><stop offset=".5" stop-color="#F3E3C6"/><stop offset="1" stop-color="#D8C2A0"/>
</linearGradient>
<linearGradient id="ktWine" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#5A8668"/><stop offset=".5" stop-color="#2F4F3A"/><stop offset="1" stop-color="#1B3024"/>
</linearGradient>
<linearGradient id="ktMilk" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#F3F7FA"/><stop offset="1" stop-color="#D8E4EC"/>
</linearGradient>

<!-- Diwali: terracotta clay, brass, marigold and warm flame -->
<linearGradient id="dvClay" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F0AE79"/><stop offset=".5" stop-color="#C96D42"/><stop offset="1" stop-color="#8E3A21"/>
</linearGradient>
<linearGradient id="dvBrass" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFF1BE"/><stop offset=".45" stop-color="#DCA94A"/><stop offset="1" stop-color="#8C5A14"/>
</linearGradient>
<linearGradient id="dvMarigold" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFE39A"/><stop offset=".5" stop-color="#F5A623"/><stop offset="1" stop-color="#C46A0A"/>
</linearGradient>
<radialGradient id="dvMarigoldRadial" cx=".35" cy=".3" r=".85">
  <stop offset="0" stop-color="#FFF0BC"/><stop offset=".55" stop-color="#F7B23B"/><stop offset="1" stop-color="#C46A0A"/>
</radialGradient>
<linearGradient id="dvPlum" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#8E3A5E"/><stop offset=".5" stop-color="#5A1E3A"/><stop offset="1" stop-color="#2E0D1D"/>
</linearGradient>
<linearGradient id="dvLeaf" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#A8DB8A"/><stop offset=".5" stop-color="#4F9A44"/><stop offset="1" stop-color="#2C6B2B"/>
</linearGradient>
<linearGradient id="dvCream" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFF8E8"/><stop offset=".55" stop-color="#F4E4C1"/><stop offset="1" stop-color="#D8BF92"/>
</linearGradient>
<radialGradient id="dvFlame" cx=".4" cy=".35" r=".8">
  <stop offset="0" stop-color="#FFFBE0"/><stop offset=".4" stop-color="#FFC93C"/><stop offset=".75" stop-color="#F08A1C"/><stop offset="1" stop-color="#D4520E"/>
</radialGradient>

<!-- Christmas: pine, candy red, gingerbread and warm cream -->
<linearGradient id="cmPine" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#4E9366"/><stop offset=".5" stop-color="#22623F"/><stop offset="1" stop-color="#0E3A26"/>
</linearGradient>
<linearGradient id="cmRed" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F4857C"/><stop offset=".5" stop-color="#C8392F"/><stop offset="1" stop-color="#7E1A16"/>
</linearGradient>
<linearGradient id="cmCream" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFCF3"/><stop offset=".55" stop-color="#F4E8D0"/><stop offset="1" stop-color="#D9C6A0"/>
</linearGradient>
<linearGradient id="cmGinger" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F5CE8C"/><stop offset=".5" stop-color="#C98A45"/><stop offset="1" stop-color="#8F5A25"/>
</linearGradient>
<linearGradient id="cmSnow" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#EAF4FA"/><stop offset="1" stop-color="#BFD8E8"/>
</linearGradient>

<!-- New Year countdown: midnight navy, metallic gold and party colours -->
<linearGradient id="nyNavy" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#46679E"/><stop offset=".5" stop-color="#223A6B"/><stop offset="1" stop-color="#0E1B3A"/>
</linearGradient>
<linearGradient id="nyGold" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFF4C2"/><stop offset=".45" stop-color="#E4B94F"/><stop offset="1" stop-color="#9A6A12"/>
</linearGradient>
<linearGradient id="nyPink" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFC2D0"/><stop offset=".5" stop-color="#E86A8A"/><stop offset="1" stop-color="#A83B55"/>
</linearGradient>
<linearGradient id="nyTeal" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#9AEEE2"/><stop offset=".5" stop-color="#2A9D8F"/><stop offset="1" stop-color="#14635C"/>
</linearGradient>
<linearGradient id="nyPurple" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#D3C2F5"/><stop offset=".5" stop-color="#8468BD"/><stop offset="1" stop-color="#4A357A"/>
</linearGradient>

<!-- Lunar New Year: lacquer red, jade, mandarin orange and bright gold -->
<linearGradient id="lnRed" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F4776A"/><stop offset=".5" stop-color="#C0271F"/><stop offset="1" stop-color="#7A1310"/>
</linearGradient>
<linearGradient id="lnCream" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFBF0"/><stop offset=".55" stop-color="#F6EAD2"/><stop offset="1" stop-color="#DCC9A3"/>
</linearGradient>
<linearGradient id="lnJade" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#A8E0C0"/><stop offset=".5" stop-color="#3E9E6E"/><stop offset="1" stop-color="#1E6440"/>
</linearGradient>
<radialGradient id="lnOrange" cx=".35" cy=".3" r=".85">
  <stop offset="0" stop-color="#FFD9A0"/><stop offset=".55" stop-color="#F2952A"/><stop offset="1" stop-color="#B85A08"/>
</radialGradient>
<radialGradient id="lnOrangeRadial" cx=".35" cy=".3" r=".85">
  <stop offset="0" stop-color="#FFE7BC"/><stop offset=".55" stop-color="#F7AC42"/><stop offset="1" stop-color="#C46A0A"/>
</radialGradient>
<linearGradient id="lnGold" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFF6CC"/><stop offset=".45" stop-color="#E7BE5A"/><stop offset="1" stop-color="#9C6E18"/>
</linearGradient>
<linearGradient id="lnBamboo" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F5E6C8"/><stop offset=".5" stop-color="#D8BE93"/><stop offset="1" stop-color="#A98A5E"/>
</linearGradient>

<!-- Birthday: candy pink, lilac, mint, sponge and chocolate -->
<linearGradient id="bdPink" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFE2EC"/><stop offset=".5" stop-color="#F29BB6"/><stop offset="1" stop-color="#C4637F"/>
</linearGradient>
<linearGradient id="bdLilac" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#EDE1FC"/><stop offset=".5" stop-color="#BFA2EE"/><stop offset="1" stop-color="#8C6BC4"/>
</linearGradient>
<linearGradient id="bdMint" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#D6F6E9"/><stop offset=".5" stop-color="#7FD3B4"/><stop offset="1" stop-color="#3F9C7C"/>
</linearGradient>
<linearGradient id="bdCream" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFF6DF"/><stop offset=".55" stop-color="#F2DCAE"/><stop offset="1" stop-color="#CDB27C"/>
</linearGradient>
<linearGradient id="bdChoco" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#E7C08A"/><stop offset=".5" stop-color="#C08A4E"/><stop offset="1" stop-color="#8A5A28"/>
</linearGradient>

<!-- School days: navy canvas, pencil wood and slate -->
<linearGradient id="sdNavy" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#6A88C4"/><stop offset=".5" stop-color="#2F4E8E"/><stop offset="1" stop-color="#1B3160"/>
</linearGradient>
<linearGradient id="sdWood" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F7E2BE"/><stop offset=".5" stop-color="#D9B078"/><stop offset="1" stop-color="#A87B42"/>
</linearGradient>
<linearGradient id="sdSlate" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#5A6570"/><stop offset=".5" stop-color="#333D47"/><stop offset="1" stop-color="#1E252B"/>
</linearGradient>
<linearGradient id="sdPaper" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#FBFBF6"/><stop offset="1" stop-color="#E3E2D8"/>
</linearGradient>

<!-- Matchday: pitch green, leather, tan card and enamel red -->
<linearGradient id="fbGrass" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#8FD47A"/><stop offset=".5" stop-color="#439B4A"/><stop offset="1" stop-color="#1F6330"/>
</linearGradient>
<linearGradient id="fbRoyal" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#7E9DF0"/><stop offset=".45" stop-color="#3355C2"/><stop offset="1" stop-color="#1B2E7A"/>
</linearGradient>
<linearGradient id="fbNavy" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#46579C"/><stop offset=".5" stop-color="#222F6B"/><stop offset="1" stop-color="#0D1638"/>
</linearGradient>
<linearGradient id="fbYellow" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFF6B8"/><stop offset=".5" stop-color="#F5D54E"/><stop offset="1" stop-color="#C9A012"/>
</linearGradient>
<linearGradient id="fbCharcoal" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#5C626B"/><stop offset=".5" stop-color="#2C3037"/><stop offset="1" stop-color="#14171C"/>
</linearGradient>
<linearGradient id="fbLime" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#E7FF9A"/><stop offset=".5" stop-color="#A9E23C"/><stop offset="1" stop-color="#5E9A10"/>
</linearGradient>
<linearGradient id="fbSilver" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFFFF"/><stop offset=".5" stop-color="#EDF2F4"/><stop offset="1" stop-color="#AEB9BF"/>
</linearGradient>
<linearGradient id="fbCreamCard" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFDF0"/><stop offset=".55" stop-color="#F8EECF"/><stop offset="1" stop-color="#DCC79A"/>
</linearGradient>
<linearGradient id="fbLeather" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFDF6"/><stop offset=".55" stop-color="#F0E7D6"/><stop offset="1" stop-color="#C9BCA2"/>
</linearGradient>
<linearGradient id="fbTan" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F3DDB4"/><stop offset=".5" stop-color="#D2AC72"/><stop offset="1" stop-color="#9A7340"/>
</linearGradient>
<linearGradient id="fbEnamel" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F37A6E"/><stop offset=".5" stop-color="#C33A30"/><stop offset="1" stop-color="#7C1C17"/>
</linearGradient>

<!-- Japanese stationery: washi, rice eraser, ink, bamboo, lacquer and kraft -->
<linearGradient id="jpWashi" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFE9EF"/><stop offset=".5" stop-color="#F4B9C7"/><stop offset="1" stop-color="#C98397"/>
</linearGradient>
<linearGradient id="jpWashiDeep" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F7C9D4"/><stop offset=".5" stop-color="#D38FA2"/><stop offset="1" stop-color="#A45D72"/>
</linearGradient>
<linearGradient id="jpCardboard" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F6E5C4"/><stop offset=".5" stop-color="#DCBF8C"/><stop offset="1" stop-color="#AE8C5B"/>
</linearGradient>
<linearGradient id="jpRice" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#F7F4E9"/><stop offset="1" stop-color="#DBD6C3"/>
</linearGradient>
<linearGradient id="jpNori" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#5F7F55"/><stop offset=".5" stop-color="#2F4D2C"/><stop offset="1" stop-color="#162B17"/>
</linearGradient>
<linearGradient id="jpPorcelain" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#F1F4F7"/><stop offset="1" stop-color="#C9D4DD"/>
</linearGradient>
<linearGradient id="jpInk" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#7A9BDD"/><stop offset=".5" stop-color="#2E5097"/><stop offset="1" stop-color="#13285C"/>
</linearGradient>
<linearGradient id="jpBamboo" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F9EAB0"/><stop offset=".48" stop-color="#DBC05A"/><stop offset="1" stop-color="#9C8225"/>
</linearGradient>
<linearGradient id="jpVermilion" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FF9481"/><stop offset=".5" stop-color="#D23B2B"/><stop offset="1" stop-color="#7E1710"/>
</linearGradient>
<linearGradient id="jpSteel" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FCFDFE"/><stop offset=".45" stop-color="#C9D2D8"/><stop offset="1" stop-color="#7C868D"/>
</linearGradient>
<linearGradient id="jpPaper" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFDF6"/><stop offset=".55" stop-color="#F6EFDD"/><stop offset="1" stop-color="#D8CDB2"/>
</linearGradient>
<linearGradient id="jpWood" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#F3D7A6"/><stop offset=".5" stop-color="#C99A62"/><stop offset="1" stop-color="#8A6134"/>
</linearGradient>
<linearGradient id="jpCream" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFFCF3"/><stop offset=".55" stop-color="#F3E7CF"/><stop offset="1" stop-color="#D2BE99"/>
</linearGradient>
<linearGradient id="jpOrange" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFC08A"/><stop offset=".5" stop-color="#F07F2E"/><stop offset="1" stop-color="#B7420C"/>
</linearGradient>
`;
