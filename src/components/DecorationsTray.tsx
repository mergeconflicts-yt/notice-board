import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts } from '../theme';
import { getPacks } from '../lib/api';
import { MagnetArt } from './MagnetArt';
import { Pack, PackArt } from '../types';

type Props = {
  visible: boolean;
  art: PackArt[];
  onPlace: (artId: string) => void;
  onClose: () => void;
  onOpenShop: () => void;
};

const CELL_GAP = 10;
const SHEET_PAD = 18;
/** Target minimum cell width; the grid then shares the row evenly. */
const CELL_MIN = 84;

function packLabel(packId: string): string {
  return packId
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** One tappable thumbnail. Memoised so scrolled-in rows never re-render the
 *  packs that are already on screen. */
const TrayCell = memo(function TrayCell({
  art,
  size,
  width,
  onPlace,
}: {
  art: PackArt;
  size: number;
  width: number;
  onPlace: (artId: string) => void;
}) {
  return (
    <Pressable
      onPress={() => onPlace(art.artId)}
      style={[styles.cell, { width }]}
      accessibilityRole="button"
      accessibilityLabel={`Add ${art.label}`}
    >
      {/* Thumbnails never lift, so render them without Reanimated: the board's
          `Magnet` would mount two animated views + a shared value per cell. */}
      <MagnetArt art={art} size={size} static />
      <Text numberOfLines={1} style={styles.cellLabel}>
        {art.label}
      </Text>
    </Pressable>
  );
});

type Group = {
  packId: string;
  name: string;
  magnets: PackArt[];
  stickers: PackArt[];
};

type TrayRow =
  | { key: string; kind: 'pack'; name: string; count: number }
  | { key: string; kind: 'section'; name: string; count: number }
  | { key: string; kind: 'cells'; items: PackArt[] };

/** Flatten the pack → section → grid hierarchy into fixed-height list rows so
 *  the tray can virtualise instead of mounting the whole catalogue at once. */
function buildRows(groups: Group[], columns: number): TrayRow[] {
  const rows: TrayRow[] = [];
  groups.forEach((group) => {
    rows.push({
      key: `pack:${group.packId}`,
      kind: 'pack',
      name: group.name,
      count: group.magnets.length + group.stickers.length,
    });
    const sections = [
      { id: 'magnets', name: 'Magnets', items: group.magnets },
      { id: 'stickers', name: 'Stickers', items: group.stickers },
    ];
    // Only label the kinds when a pack actually mixes them (Starter's magnet
    // and sticker sets). A magnets-only pack reads better as one grid.
    const showSectionHeadings = group.magnets.length > 0 && group.stickers.length > 0;
    sections.forEach((section) => {
      if (section.items.length === 0) return;
      if (showSectionHeadings) {
        rows.push({
          key: `section:${group.packId}:${section.id}`,
          kind: 'section',
          name: section.name,
          count: section.items.length,
        });
      }
      for (let start = 0; start < section.items.length; start += columns) {
        rows.push({
          key: `cells:${group.packId}:${section.id}:${start}`,
          kind: 'cells',
          items: section.items.slice(start, start + columns),
        });
      }
    });
  });
  return rows;
}

/** Decorations tray (M-9, §6.1 interaction model): tap a magnet to drop it on
 *  the door, drag placed magnets in decorate mode. Items are grouped by pack so
 *  a long catalogue stays easy to scan. */
export function DecorationsTray({
  visible,
  art,
  onPlace,
  onClose,
  onOpenShop,
}: Props) {
  const [packs, setPacks] = useState<Pack[]>([]);
  const { width } = useWindowDimensions();

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    void getPacks()
      .then((next) => {
        if (alive) setPacks(next);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [visible]);

  // Keep the cell callback stable across parent re-renders so memoised cells
  // don't all invalidate every time the board state changes.
  const onPlaceRef = useRef(onPlace);
  useEffect(() => {
    onPlaceRef.current = onPlace;
  });
  const place = useCallback((artId: string) => onPlaceRef.current(artId), []);

  const groups = useMemo(() => {
    const order = new Map(packs.map((pack, index) => [pack.id, index]));
    const byPack = new Map<string, PackArt[]>();
    art.forEach((item) => {
      if (item.kind !== 'magnet' && item.kind !== 'sticker') return;
      const list = byPack.get(item.packId);
      if (list) list.push(item);
      else byPack.set(item.packId, [item]);
    });
    return [...byPack.entries()]
      .map(([packId, items]) => ({
        packId,
        name: packs.find((pack) => pack.id === packId)?.name ?? packLabel(packId),
        magnets: items.filter((item) => item.kind === 'magnet'),
        stickers: items.filter((item) => item.kind === 'sticker'),
      }))
      .filter((group) => group.magnets.length + group.stickers.length > 0)
      .sort((a, b) => {
        const rankA = order.get(a.packId) ?? Number.MAX_SAFE_INTEGER;
        const rankB = order.get(b.packId) ?? Number.MAX_SAFE_INTEGER;
        return rankA === rankB ? a.name.localeCompare(b.name) : rankA - rankB;
      });
  }, [art, packs]);

  const innerWidth = Math.max(240, width - SHEET_PAD * 2);
  const columns = Math.max(
    2,
    Math.min(6, Math.floor((innerWidth + CELL_GAP) / (CELL_MIN + CELL_GAP))),
  );
  const cellWidth = Math.floor(
    (innerWidth - CELL_GAP * (columns - 1)) / columns,
  );
  const cellArt = Math.min(96, cellWidth - 16);
  const rows = useMemo(() => buildRows(groups, columns), [groups, columns]);

  const renderRow = useCallback(
    ({ item }: { item: TrayRow }) => {
      if (item.kind === 'pack') {
        return (
          <View style={styles.packHead}>
            <Text style={styles.packTitle}>{item.name}</Text>
            <View style={styles.packCount}>
              <Text style={styles.packCountText}>{item.count}</Text>
            </View>
          </View>
        );
      }
      if (item.kind === 'section') {
        return (
          <View style={styles.sectionHead}>
            <Text style={styles.section}>{item.name}</Text>
            <Text style={styles.sectionCount}>{item.count}</Text>
          </View>
        );
      }
      return (
        <View style={styles.gridRow}>
          {item.items.map((a) => (
            <TrayCell
              key={a.artId}
              art={a}
              size={cellArt}
              width={cellWidth}
              onPlace={place}
            />
          ))}
        </View>
      );
    },
    [cellArt, cellWidth, place],
  );

  // Render the sheet in the screen's own hierarchy rather than in a native
  // `Modal`. Measured on device: the exact same thumbnails scroll smoothly in
  // the shop's pack pages but stutter inside the modal, so the native modal
  // host (its own presented view controller/window) is the difference, not the
  // list content. In-tree this list behaves like any other app screen.
  const [slide] = useState(() => new Animated.Value(0));
  const closing = useRef(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!visible) return;
    closing.current = false;
    slide.setValue(0);
    Animated.timing(slide, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, slide]);

  const requestClose = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(slide, {
      toValue: 0,
      duration: 180,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onCloseRef.current();
    });
  }, [slide]);

  // `Modal` gave us Android's back button for free; keep that behaviour.
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      requestClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, requestClose]);

  // Close this sheet before opening the shop: otherwise the tray stays on top
  // of the pushed shop screen (and the board comes back still in decorate mode).
  const openShop = () => {
    onClose();
    onOpenShop();
  };

  if (!visible) return null;

  const translateY = slide.interpolate({ inputRange: [0, 1], outputRange: [720, 0] });

  return (
    <View style={styles.overlay} accessibilityViewIsModal accessibilityLabel="Decorate">
      <Pressable
        style={styles.scrim}
        onPress={requestClose}
        accessibilityRole="button"
        accessibilityLabel="Close the decorations tray"
      />
      <Animated.View style={[styles.sheet, { transform: [{ translateY }] }]}>
        <LinearGradient
          colors={[colors.shop.skyTop, colors.shop.skyBottom]}
          start={{ x: 0.15, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={styles.sheetDecor}>
          <View style={[styles.decoBlob, styles.decoPink]} />
          <View style={[styles.decoBlob, styles.decoGold]} />
        </View>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.title}>Decorate</Text>
          <Pressable
            onPress={openShop}
            style={styles.shopBtn}
            accessibilityRole="button"
            accessibilityLabel="Get more packs, open the shop"
          >
            <MaterialCommunityIcons name="storefront-outline" size={16} color={colors.ink} />
            <Text style={styles.shopText}>Get more</Text>
          </Pressable>
          <Pressable onPress={requestClose} hitSlop={8} style={styles.doneBtn}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </View>

        <Text style={styles.hint}>
          Tap one to add it. Drag it on the fridge to move it.
        </Text>

        {groups.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.empty}>Your magnet tray is empty.</Text>
            <Pressable
              onPress={openShop}
              style={styles.emptyShop}
              accessibilityRole="button"
              accessibilityLabel="Get more packs"
            >
              <Text style={styles.emptyShopText}>Get more packs</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(row) => row.key}
            renderItem={renderRow}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            // Keep only a screen and a half of rows mounted: the sheet is
            // translucent over the live fridge, and every mounted thumbnail is
            // another layer the compositor blends each frame.
            initialNumToRender={10}
            maxToRenderPerBatch={8}
            windowSize={3}
          />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  scrim: { flex: 1, backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: colors.shop.skyTop,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: SHEET_PAD,
    paddingBottom: 28,
    maxHeight: '75%',
    overflow: 'hidden',
    shadowColor: colors.shadow,
    shadowOpacity: 0.3,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: -8 },
    elevation: 12,
  },
  sheetDecor: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  decoBlob: { position: 'absolute', borderRadius: 999 },
  decoPink: {
    width: 190,
    height: 190,
    top: -80,
    right: -60,
    backgroundColor: colors.shop.blobPink,
  },
  decoGold: {
    width: 170,
    height: 170,
    bottom: -70,
    left: -60,
    backgroundColor: colors.shop.blobGold,
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.divider,
    marginTop: 10,
    marginBottom: 10,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontFamily: fonts.hand.bold, fontSize: 34, lineHeight: 36, color: colors.ink },
  shopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: colors.brandYellow,
    shadowColor: colors.shadow,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  shopText: { fontFamily: fonts.ui.bold, fontSize: 13, color: colors.ink },
  doneBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  doneText: { fontFamily: fonts.ui.bold, fontSize: 15, color: colors.accentDeep },
  hint: {
    fontFamily: fonts.ui.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.inkSoft,
    marginTop: 4,
    marginBottom: 12,
  },
  empty: {
    fontFamily: fonts.ui.regular,
    fontSize: 14,
    color: colors.inkSoft,
    paddingVertical: 24,
    textAlign: 'center',
  },
  emptyWrap: { alignItems: 'center', paddingVertical: 12, gap: 4 },
  emptyShop: {
    minHeight: 48,
    borderRadius: 999,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandYellow,
  },
  emptyShopText: { fontFamily: fonts.ui.extraBold, fontSize: 15, color: colors.ink },
  listContent: { paddingBottom: 8 },
  packHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
    marginBottom: 8,
  },
  packTitle: {
    flex: 1,
    fontFamily: fonts.hand.bold,
    fontSize: 30,
    lineHeight: 32,
    color: colors.ink,
  },
  packCount: {
    backgroundColor: colors.brandYellow,
    borderRadius: 999,
    minWidth: 30,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 9,
    transform: [{ rotate: '2deg' }],
  },
  packCountText: { fontFamily: fonts.ui.extraBold, fontSize: 12, color: colors.ink },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 0,
    marginBottom: 9,
  },
  section: {
    fontFamily: fonts.hand.bold,
    fontSize: 21,
    lineHeight: 23,
    color: colors.inkSoft,
  },
  sectionCount: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 11,
    color: colors.ink,
    backgroundColor: colors.selected,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  gridRow: { flexDirection: 'row', gap: CELL_GAP, marginBottom: CELL_GAP },
  cell: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.shop.tile,
    borderWidth: 1,
    borderColor: colors.shop.shelf,
    shadowColor: colors.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cellLabel: {
    fontFamily: fonts.ui.semibold,
    fontSize: 11,
    color: colors.inkSoft,
    paddingHorizontal: 4,
    maxWidth: '100%',
    textAlign: 'center',
  },
});
