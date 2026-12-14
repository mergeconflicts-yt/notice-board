import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PaperTexture } from '../../components/NotePaper';
import { MagnetArt } from '../../components/MagnetArt';
import { colors, fonts } from '../../theme';
import type { PackArt } from '../../types';

/**
 * Dev-only paper and magnet preview for the family and festival packs. Not
 * linked from any production screen and redirects away outside a dev build.
 * Papers render exactly as the board does; magnets load from Storage through
 * the same `artSources` path the decorations tray uses.
 */
type Paper = { name: string; bg: string; ink: string; texture: string; header?: string };

const PACKS: { name: string; papers: Paper[] }[] = [
  {
    name: 'Star chart',
    papers: [
      { name: 'Reward chart', bg: '#FFFCF2', ink: '#4A3E22', texture: 'reward_chart' },
      { name: 'Star dots', bg: '#FFFDF6', ink: '#3E362E', texture: 'star_dots' },
      { name: 'Tick boxes', bg: '#FFFDF7', ink: '#3E3A32', texture: 'tick_boxes' },
      { name: 'Certificate', bg: '#FFFCF3', ink: '#4A3E22', texture: 'certificate' },
    ],
  },
  {
    name: 'Birthday',
    papers: [
      { name: 'Invitation', bg: '#FFF9F6', ink: '#463043', texture: 'invitation' },
      { name: 'Sprinkles', bg: '#FFFDFB', ink: '#3A3340', texture: 'sprinkles' },
      { name: 'Wrapping paper', bg: '#FFFFFF', ink: '#333A48', texture: 'wrapping_paper' },
      { name: 'Candle row', bg: '#FFFBF4', ink: '#40383A', texture: 'candle_row' },
    ],
  },
  {
    name: 'School days',
    papers: [
      { name: 'Handwriting lines', bg: '#FFFFFF', ink: '#33415C', texture: 'handwriting' },
      { name: 'Permission slip', bg: '#FFFFFF', ink: '#333B47', texture: 'permission_slip' },
      { name: 'Blackboard', bg: '#2C3A33', ink: '#F2F6F2', texture: 'blackboard' },
      { name: 'Composition', bg: '#FFFFFF', ink: '#33383D', texture: 'composition' },
    ],
  },
  {
    name: 'Matchday',
    papers: [
      { name: 'Tactics board', bg: '#FBFAF2', ink: '#2F3D31', texture: 'tactics_board' },
      { name: 'Scoreboard', bg: '#232B22', ink: '#DDE5D6', texture: 'scoreboard' },
      { name: 'Ticket stub', bg: '#FCF6DC', ink: '#6B4A2A', texture: 'ticket_stub' },
    ],
  },
  {
    name: 'Christmas',
    papers: [
      { name: 'Candy stripe', bg: '#FBEEE9', ink: '#8E241E', texture: 'candy_stripe' },
      { name: 'Snowfall', bg: '#FBFDFF', ink: '#33566E', texture: 'snowfall' },
      { name: 'Fair Isle', bg: '#FBF5E8', ink: '#4A3A2E', texture: 'fair_isle', header: '#C0392B' },
    ],
  },
  {
    name: 'New Year countdown',
    papers: [
      { name: 'Fireworks', bg: '#1E2A4A', ink: '#F6E7B0', texture: 'fireworks' },
      { name: 'Confetti', bg: '#FFFFFF', ink: '#22304A', texture: 'confetti' },
      { name: 'Streamers', bg: '#FFFDF4', ink: '#3A3A46', texture: 'streamers' },
    ],
  },
  {
    name: 'Lunar New Year',
    papers: [
      { name: 'Red packet', bg: '#A11E18', ink: '#FFF6E4', texture: 'red_packet' },
      { name: 'Plum blossom', bg: '#FDF7F4', ink: '#5A3340', texture: 'plum_blossom' },
      { name: 'Coin lattice', bg: '#FBF3DE', ink: '#5C4310', texture: 'coin_lattice' },
    ],
  },
  {
    name: 'Japanese stationery',
    papers: [
      { name: 'Grid memo', bg: '#FFFDF6', ink: '#5C5A4E', texture: 'grid' },
      { name: 'Binsen letter', bg: '#FFFDF7', ink: '#5E4A4A', texture: 'binsen' },
      { name: 'Kraft', bg: '#EAD3A0', ink: '#3F2E16', texture: 'kraft' },
      { name: 'Seigaiha wave', bg: '#F7FAFD', ink: '#33495C', texture: 'seigaiha' },
    ],
  },
  {
    name: 'Kitchen',
    papers: [
      { name: 'Recipe card', bg: '#FFF9E9', ink: '#5A3A26', texture: 'recipe_card' },
      { name: 'Tea towel', bg: '#FFFDF6', ink: '#5B4038', texture: 'tea_towel' },
      { name: 'Enamel rim', bg: '#FBFDFF', ink: '#33445C', texture: 'enamel_rim' },
      { name: 'Lemon print', bg: '#FFFDF0', ink: '#5A4A1E', texture: 'lemon_print' },
    ],
  },
  {
    name: 'Cute originals',
    papers: [
      { name: 'Pink gingham', bg: '#FBEFF2', ink: '#6E4550', texture: 'pink_gingham' },
      { name: 'Heart dots', bg: '#FFF7F6', ink: '#6E4550', texture: 'hearts' },
      { name: 'Cloud nine', bg: '#FCE9F0', ink: '#6B4450', texture: 'clouds' },
      { name: 'Sparkle dust', bg: '#F7F1FA', ink: '#6B4664', texture: 'sparkles' },
    ],
  },
];

const MAGNET_PACKS: { name: string; packId: string; version: number; items: [string, string][] }[] = [
  {
    name: 'Japanese stationery',
    packId: 'japanese_stationery',
    version: 1,
    items: [
      ['jp_washitape', 'Washi tape'],
      ['jp_onigiri', 'Onigiri eraser'],
      ['jp_hanko', 'Hanko stamp'],
      ['jp_inkbottle', 'Ink bottle'],
      ['jp_brushpen', 'Brush pen'],
      ['jp_origamicrane', 'Origami crane'],
      ['jp_binderclip', 'Binder clip'],
      ['jp_scissors', 'Scissors'],
      ['jp_sharpener', 'Pencil sharpener'],
      ['jp_notebook', 'Ring notebook'],
    ],
  },
  {
    name: 'Kitchen',
    packId: 'kitchen',
    version: 2,
    items: [
      ['kt_eggcarton', 'Egg tray'],
      ['kt_friedegg', 'Fried egg'],
      ['kt_whisk', 'Whisk'],
      ['kt_kettle', 'Kettle'],
      ['kt_basket', 'Breakfast basket'],
      ['kt_tomatosack', 'Tomato sack'],
      ['kt_breadbag', 'Bread sack'],
      ['kt_toaster', 'Toaster'],
      ['kt_jamjar', 'Jam jar'],
      ['kt_skewer', 'Candied fruit'],
      ['kt_espresso', 'Espresso'],
      ['kt_milk', 'Milk carton'],
      ['kt_rollingpin', 'Rolling pin'],
      ['kt_ovenmitt', 'Oven mitt'],
    ],
  },
  {
    name: 'Cute originals',
    packId: 'cute',
    version: 3,
    items: [
      ['cu_mochi', 'Mochi the cat'],
      ['cu_strawberry', 'Strawberry'],
      ['cu_bow', 'Satin bow'],
      ['cu_bunny', 'Bunny plush'],
      ['cu_toast', 'Squishy cat bread'],
      ['cu_sunglasses', 'Heart sunglasses'],
      ['cu_mic', 'Sparkle mic'],
      ['cu_rainbow', 'Rainbow'],
      ['cu_butterfly', 'Butterfly clip'],
      ['cu_lovebracelet', 'LOVE bracelet'],
      ['cu_macaron', 'Macaron'],
      ['cu_cherry', 'Cherries'],
      ['cu_flower', 'Flower'],
      ['cu_cupcake', 'Cupcake'],
      ['cu_shake', 'Strawberry shake'],
      ['cu_cookie', 'Cookie'],
      ['cu_cloud', 'Sleepy cloud'],
      ['cu_sparkle', 'Sparkles'],
    ],
  },
  {
    name: 'Star chart',
    packId: 'star_chart',
    version: 3,
    items: [
      ['sc_rewardjar', 'Reward jar'],
      ['sc_firstplace', 'First place'],
      ['sc_welldone', 'Well done'],
      ['sc_smiley', 'Smiley'],
      ['sc_medal', 'Medal'],
      ['sc_choretimer', 'Chore timer'],
      ['sc_superhelper', 'Super helper'],
      ['sc_goldstar', 'Gold star'],
      ['sc_crown', 'Crown'],
      ['sc_plusone', '+1'],
    ],
  },
  {
    name: 'Birthday',
    packId: 'birthday',
    version: 1,
    items: [
      ['bd_cake', 'Birthday cake'],
      ['bd_pinata', 'Piñata'],
      ['bd_bunting', 'Bunting'],
      ['bd_cones', 'Ice-cream cone'],
      ['bd_lollipop', 'Lollipop'],
      ['bd_donut', 'Sprinkle doughnut'],
      ['bd_goodybag', 'Goody bag'],
      ['bd_invite', 'Party invite'],
      ['bd_badge', "It's my birthday"],
      ['bd_wish', 'Make a wish'],
    ],
  },
  {
    name: 'School days',
    packId: 'school_days',
    version: 1,
    items: [
      ['sd_backpack', 'Backpack'],
      ['sd_pencil', 'Pencil'],
      ['sd_apple', 'Apple'],
      ['sd_lunchbox', 'Lunch box'],
      ['sd_crayons', 'Crayon box'],
      ['sd_globe', 'Globe'],
      ['sd_calculator', 'Calculator'],
      ['sd_paint', 'Paint palette'],
      ['sd_aplus', 'A+'],
      ['sd_homework', 'Homework'],
    ],
  },
  {
    name: 'Matchday',
    packId: 'football',
    version: 3,
    items: [
      ['fb_ball', 'Football'],
      ['fb_jersey', 'Team shirt'],
      ['fb_whistle', 'Whistle'],
      ['fb_scarf', 'Scarf'],
      ['fb_foamfinger', 'Foam finger'],
      ['fb_ticket', 'Match ticket'],
      ['fb_boot', 'Football boot'],
      ['fb_trophy', 'Trophy'],
      ['fb_cap', 'Team cap'],
      ['fb_pennant', 'Pennant'],
    ],
  },
  {
    name: 'Lunar New Year',
    packId: 'lunar_new_year',
    version: 1,
    items: [
      ['ln_envelope', 'Red envelope'],
      ['ln_lion', 'Lion dance head'],
      ['ln_oranges', 'Mandarin oranges'],
      ['ln_firecrackers', 'Firecrackers'],
      ['ln_dumplings', 'Dumplings'],
      ['ln_fu', 'Fu charm'],
      ['ln_ingot', 'Gold ingot'],
      ['ln_goat', 'Lucky goat'],
    ],
  },
];

function magnetArt(packId: string, version: number, artId: string, label: string): PackArt {
  return {
    artId,
    packId,
    kind: 'magnet',
    label,
    path: `packs/${packId}/v${version}/${artId}@3x.webp`,
    w: 64,
    h: 64,
  };
}

export default function PaperPreview() {
  if (!__DEV__) return <Redirect href="/" />;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Pack art preview</Text>
        <Text style={styles.sub}>Dev only. Swatches at 88 pt, sheets at 120 pt.</Text>

        {MAGNET_PACKS.map((pack) => (
          <View key={pack.packId} style={styles.section}>
            <Text style={styles.h2}>{pack.name} magnets</Text>
            <View style={styles.magnetRow}>
              {pack.items.map(([artId, label]) => (
                <View key={artId} style={styles.magnetTile}>
                  <MagnetArt
                    art={magnetArt(pack.packId, pack.version, artId, label)}
                    size={58}
                    static
                  />
                </View>
              ))}
            </View>
          </View>
        ))}

        {PACKS.map((pack) => (
          <View key={pack.name} style={styles.section}>
            <Text style={styles.h2}>{pack.name} papers</Text>
            <View style={styles.row}>
              {pack.papers.map((paper) => (
                <View key={paper.name} style={styles.swatchWrap}>
                  <View style={[styles.swatch, { backgroundColor: paper.bg }]}>
                    <PaperTexture
                      texture={paper.texture}
                      ink={paper.ink}
                      header={paper.header}
                      scale={1.3}
                    />
                    <View style={styles.swatchPin} />
                  </View>
                  <Text style={styles.caption}>{paper.name}</Text>
                </View>
              ))}
            </View>

            <View style={styles.sheetRow}>
              {pack.papers.map((paper) => (
                <View key={paper.name} style={[styles.sheet, { backgroundColor: paper.bg }]}>
                  <PaperTexture
                    texture={paper.texture}
                    ink={paper.ink}
                    header={paper.header}
                    scale={2.4}
                  />
                  <Text style={[styles.sheetTitle, { color: paper.ink }]}>Groceries</Text>
                  <Text style={[styles.sheetBody, { color: paper.ink }]}>
                    Milk{'\n'}Bread{'\n'}Something for Sunday
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 18 },
  title: { fontFamily: fonts.hand.bold, fontSize: 28, color: colors.ink },
  sub: { fontFamily: fonts.ui.regular, fontSize: 13, color: colors.inkSoft },
  section: { gap: 10 },
  h2: { fontFamily: fonts.hand.bold, fontSize: 20, color: colors.ink },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatchWrap: { alignItems: 'center', gap: 6 },
  swatch: {
    width: 88,
    height: 104,
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20, 60, 52, 0.18)',
    shadowColor: '#143C34',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  swatchPin: {
    position: 'absolute',
    top: -5,
    left: '50%',
    marginLeft: -6,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#F26B1D',
  },
  caption: { fontFamily: fonts.ui.regular, fontSize: 12, color: colors.ink },
  magnetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  magnetTile: {
    width: 70,
    height: 70,
    borderRadius: 12,
    backgroundColor: '#4E7A5C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  sheet: {
    width: 120,
    height: 146,
    borderRadius: 3,
    overflow: 'hidden',
    padding: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20, 60, 52, 0.18)',
    shadowColor: '#143C34',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  sheetTitle: { fontFamily: fonts.hand.bold, fontSize: 15, marginBottom: 4 },
  sheetBody: { fontFamily: fonts.ui.regular, fontSize: 12, lineHeight: 18 },
});
