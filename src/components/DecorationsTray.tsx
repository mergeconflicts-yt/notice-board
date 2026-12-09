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

const CELL = 64;
/** Cell box + gap, mirrored by `styles.cell`; used to size virtualised rows. */
const CELL_W = 80;
const CELL_GAP = 10;
const SHEET_PAD = 18;

function packLabel(packId: string): string {
  return packId
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** One tappable thumbnail. Memoised so scrolled-in rows never re-render the
 *  packs that are already on screen. */
const TrayCell = memo(function TrayCell({
  art,
  onPlace,
}: {
  art: PackArt;
  onPlace: (artId: string) => void;
}) {
  return (
    <Pressable
      onPress={() => onPlace(art.artId)}
      style={styles.cell}
      accessibilityRole="button"
      accessibilityLabel={`Add ${art.label}`}
    >
      {/* Thumbnails never lift, so render them without Reanimated: the board's
          `Magnet` would mount two animated views + a shared value per cell. */}
      <MagnetArt art={art} size={CELL - 12} static />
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
  | { key: string; kind: 'pack'; name: string }
  | { key: string; kind: 'section'; name: string }
  | { key: string; kind: 'cells'; items: PackArt[] };

/** Flatten the pack → section → grid hierarchy into fixed-height list rows so
 *  the tray can virtualise instead of mounting the whole catalogue at once. */
function buildRows(groups: Group[], columns: number): TrayRow[] {
  const rows: TrayRow[] = [];
  groups.forEach((group) => {
    rows.push({ key: `pack:${group.packId}`, kind: 'pack', name: group.name });
    const sections = [
      { id: 'magnets', name: 'Magnets', items: group.magnets },
      { id: 'stickers', name: 'Stickers', items: group.stickers },
    ];
    sections.forEach((section) => {
      if (section.items.length === 0) return;
      rows.push({
        key: `section:${group.packId}:${section.id}`,
        kind: 'section',
        name: section.name,
      });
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

  const columns = Math.max(
    2,
    Math.floor((width - SHEET_PAD * 2 + CELL_GAP) / (CELL_W + CELL_GAP)),
  );
  const rows = useMemo(() => buildRows(groups, columns), [groups, columns]);

  const renderRow = useCallback(
    ({ item }: { item: TrayRow }) => {
      if (item.kind === 'pack') return <Text style={styles.packTitle}>{item.name}</Text>;
      if (item.kind === 'section') return <Text style={styles.section}>{item.name}</Text>;
      return (
        <View style={styles.gridRow}>
          {item.items.map((a) => (
            <TrayCell key={a.artId} art={a} onPlace={place} />
          ))}
        </View>
      );
    },
    [place],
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
          Tap a magnet or sticker to add it, then drag it on the fridge to move it.
        </Text>

        {groups.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.empty}>Nothing to decorate with yet.</Text>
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
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: SHEET_PAD,
    paddingBottom: 28,
    maxHeight: '75%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.hairline,
    marginTop: 10,
    marginBottom: 10,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontFamily: fonts.hand.bold, fontSize: 26, color: colors.ink },
  shopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 48,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: colors.selected,
  },
  shopText: { fontFamily: fonts.ui.bold, fontSize: 13, color: colors.ink },
  doneBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  doneText: { fontFamily: fonts.ui.bold, fontSize: 15, color: colors.accentDeep },
  hint: {
    fontFamily: fonts.ui.regular,
    fontSize: 13,
    color: colors.inkSoft,
    marginTop: 6,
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
  packTitle: {
    marginTop: 12,
    fontFamily: fonts.ui.extraBold,
    fontSize: 17,
    color: colors.ink,
  },
  gridRow: { flexDirection: 'row', gap: CELL_GAP, marginBottom: CELL_GAP },
  section: {
    fontFamily: fonts.ui.bold,
    fontSize: 13,
    color: colors.inkSoft,
    marginTop: 6,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  cell: {
    width: CELL_W,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: colors.surface,
  },
  cellLabel: {
    fontFamily: fonts.ui.regular,
    fontSize: 10,
    color: colors.inkSoft,
    maxWidth: 72,
    textAlign: 'center',
  },
});
