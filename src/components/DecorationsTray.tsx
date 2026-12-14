/* eslint-disable react-hooks/immutability -- Reanimated shared values are the
   UI-thread write channel for the drag ghost; mutating `.value` is required. */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated as RNAnimated,
  BackHandler,
  Easing,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts } from '../theme';
import {
  readRecentDecorations,
  RECENT_LIMIT,
  writeRecentDecorations,
} from '../lib/recentDecorations';
import { useSession } from '../store/session';
import { prefetchPackArt } from '../lib/packAssets';
import {
  getCachedTrayOwnership,
  getCachedTrayPacks,
  loadTrayOwnership,
  loadTrayPacks,
  readStoredTrayOwnership,
  type TrayPack as TrayPackMeta,
} from '../lib/trayCache';
import { MagnetArt } from './MagnetArt';
import { PackArt } from '../types';

type Props = {
  visible: boolean;
  boardId: string;
  art: PackArt[];
  onPlace: (artId: string) => void;
  onDropOnBoard: (
    artId: string,
    screenX: number,
    screenY: number,
  ) => boolean;
  onClose: () => void;
  onOpenShop: () => void;
  onOpenPack: (packId: string) => void;
  onPreview: (artId: string, packId: string) => void;
};

type TrayPack = Pick<
  TrayPackMeta,
  'id' | 'name' | 'priceLabel' | 'availableUntil'
> & { owned: boolean };

type TraySection = {
  id: string;
  name: string;
  priceLabel: string | null;
  availableUntil: string | null;
  owned: boolean;
  recent: boolean;
  items: PackArt[];
};

type TrayRow =
  | { kind: 'header'; key: string; section: TraySection }
  | {
      kind: 'items';
      key: string;
      section: TraySection;
      items: PackArt[];
      last: boolean;
    };

const CELL_GAP = 10;
const SHEET_PAD = 18;
/** Target minimum cell width; the grid then shares the row evenly. */
const CELL_MIN = 84;
/** Floating magnet size while dragging out of the tray. */
const DRAG_SIZE = 72;
/** Fixed header row height, matching sectionHeadWrap + sectionHeadRow. */
const HEADER_HEIGHT = 68;
const SECTION_BOTTOM_PAD = 18;

function packLabel(packId: string): string {
  return packId
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** One tappable thumbnail. Memoised so scrolled-in rows never re-render the
 *  packs that are already on screen. */
const TrayCell = memo(function TrayCell({
  art,
  section,
  size,
  width,
  premium = false,
  onItem,
  draggable = false,
  dragX,
  dragY,
  onDragStart,
  onDragEnd,
}: {
  art: PackArt;
  section: TraySection;
  size: number;
  width: number;
  premium?: boolean;
  onItem: (section: TraySection, artId: string) => void;
  draggable?: boolean;
  dragX: SharedValue<number>;
  dragY: SharedValue<number>;
  onDragStart: (artId: string, x: number, y: number) => void;
  onDragEnd: (artId: string, x: number, y: number) => void;
}) {
  const onItemRef = useRef(onItem);
  useEffect(() => {
    onItemRef.current = onItem;
  });
  const tapHandler = useCallback(() => {
    onItemRef.current(section, art.artId);
  }, [art.artId, section]);

  const pan = useMemo(() => {
    if (!draggable) return null;
    return Gesture.Pan()
      .activateAfterLongPress(500)
      .minDistance(0)
      .onStart((event) => {
        dragX.value = event.absoluteX;
        dragY.value = event.absoluteY;
        runOnJS(onDragStart)(art.artId, event.absoluteX, event.absoluteY);
      })
      .onUpdate((event) => {
        dragX.value = event.absoluteX;
        dragY.value = event.absoluteY;
      })
      .onEnd((event) => {
        runOnJS(onDragEnd)(art.artId, event.absoluteX, event.absoluteY);
      });
  }, [art.artId, draggable, dragX, dragY, onDragEnd, onDragStart]);

  const cell = (
    <Pressable
      onPress={tapHandler}
      style={[styles.cell, { width }]}
      accessible
      accessibilityRole="button"
      accessibilityLabel={
        premium
          ? `Preview ${art.label}`
          : `Add ${art.label}. Long-press and drag to place it yourself`
      }
    >
      {/* Thumbnails never lift, so render them without Reanimated: the board's
          `Magnet` would mount two animated views + a shared value per cell. */}
      <MagnetArt art={art} size={size} static />
      {premium ? (
        <View style={styles.cellStar}>
          <MaterialCommunityIcons name="star" size={9} color={colors.ink} />
        </View>
      ) : null}
      <Text numberOfLines={1} style={styles.cellLabel}>
        {art.label}
      </Text>
    </Pressable>
  );

  return pan ? <GestureDetector gesture={pan}>{cell}</GestureDetector> : cell;
});

/** Decorations tray (M-9, §6.1 interaction model): tap a magnet to drop it on
 *  the door, drag placed magnets in decorate mode. Items are grouped by pack so
 *  a long catalogue stays easy to scan. */
export function DecorationsTray({
  visible,
  boardId,
  art,
  onPlace,
  onDropOnBoard,
  onClose,
  onOpenShop,
  onOpenPack,
  onPreview,
}: Props) {
  const [packs, setPacks] = useState<TrayPack[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState('recent');
  const [dragArt, setDragArt] = useState<PackArt | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const [slide] = useState(() => new RNAnimated.Value(0));
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const ghostStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: dragX.value - DRAG_SIZE / 2 },
      { translateY: dragY.value - DRAG_SIZE / 2 },
    ],
  }));
  const { width } = useWindowDimensions();

  useEffect(() => {
    if (!visible) return;
    let alive = true;

    const withOwned = (
      list: TrayPackMeta[],
      owned: Record<string, boolean> | null | undefined,
    ) =>
      list.map((pack) => ({
        id: pack.id,
        name: pack.name,
        priceLabel: pack.priceLabel,
        availableUntil: pack.availableUntil,
        owned: pack.id === 'starter' || owned?.[pack.id] === true,
      }));

    const packsFromArt = (owned: Record<string, boolean> | null | undefined) => {
      const ids = [...new Set(art.map((item) => item.packId))];
      return ids.map((id) => ({
        id,
        name: packLabel(id),
        priceLabel: null,
        availableUntil: null,
        owned: id === 'starter' || owned?.[id] === true,
      }));
    };

    // Paint from memory immediately; never make the sheet wait on the
    // entitlement RPCs before it can show the packs.
    const cachedPacks = getCachedTrayPacks();
    const cachedOwned = getCachedTrayOwnership(boardId);

    void (async () => {
      if (cachedPacks) setPacks(withOwned(cachedPacks, cachedOwned));
      else if (art.length > 0) setPacks(packsFromArt(cachedOwned));

      const storedOwned = cachedOwned ?? (await readStoredTrayOwnership(boardId));
      if (!alive) return;
      if (!cachedPacks && art.length > 0) setPacks(packsFromArt(storedOwned));

      try {
        const list = await loadTrayPacks();
        if (!alive) return;
        const known = getCachedTrayOwnership(boardId) ?? storedOwned;
        setPacks(withOwned(list, known));

        // Refresh locks in the background; the rows are already on screen.
        const usable = await loadTrayOwnership(
          boardId,
          list.map((pack) => pack.id),
        );
        if (alive) setPacks(withOwned(list, usable));
      } catch {
        // Offline: still show the packs represented by the loaded art, with
        // unknown paid packs marked premium.
        if (alive) setPacks(packsFromArt(storedOwned));
      }
    })();
    void readRecentDecorations(useSession.getState().user?.id ?? null).then((ids) => {
      if (alive) setRecent(ids);
    });
    return () => {
      alive = false;
    };
  }, [visible, boardId, art]);

  // Keep the cell callback stable across parent re-renders so memoised cells
  // don't all invalidate every time the board state changes.
  const onPlaceRef = useRef(onPlace);
  useEffect(() => {
    onPlaceRef.current = onPlace;
  });
  const place = useCallback((artId: string) => onPlaceRef.current(artId), []);

  const remember = useCallback((artId: string) => {
    const userId = useSession.getState().user?.id ?? null;
    setRecent((prev) => {
      const next = [artId, ...prev.filter((id) => id !== artId)].slice(0, RECENT_LIMIT);
      void writeRecentDecorations(userId, next);
      return next;
    });
  }, []);

  const placeAndRemember = useCallback(
    (artId: string) => {
      remember(artId);
      place(artId);
    },
    [place, remember],
  );

  const artById = useMemo(() => new Map(art.map((item) => [item.artId, item])), [art]);

  const beginDrag = useCallback(
    (artId: string, x: number, y: number) => {
      const item = artById.get(artId);
      if (!item) return;
      dragStartRef.current = { x, y };
      remember(artId);
      setDragArt(item);
    },
    [artById, remember],
  );

  const endDrag = useCallback(
    (artId: string, x: number, y: number) => {
      const start = dragStartRef.current;
      dragStartRef.current = null;
      const moved =
        start == null ? Infinity : Math.hypot(x - start.x, y - start.y);
      // A slow tap can be promoted to a drag by the long-press threshold. If
      // the finger never really moved, treat it as the normal quick-add.
      if (moved < 24) {
        place(artId);
      } else {
        onDropOnBoard(artId, x, y);
      }
      setDragArt(null);
    },
    [onDropOnBoard, place],
  );
  const itemsByPack = useMemo(() => {
    const map = new Map<string, PackArt[]>();
    art.forEach((item) => {
      if (item.kind !== 'magnet' && item.kind !== 'sticker') return;
      const list = map.get(item.packId);
      if (list) list.push(item);
      else map.set(item.packId, [item]);
    });
    return map;
  }, [art]);
  const recentArt = useMemo(
    () =>
      recent
        .map((id) => artById.get(id))
        .filter((item): item is PackArt => Boolean(item)),
    [recent, artById],
  );

  const sections = useMemo<TraySection[]>(() => {
    const list: TraySection[] = [];
    if (recentArt.length > 0) {
      list.push({
        id: 'recent',
        name: 'Recently used',
        priceLabel: null,
        availableUntil: null,
        owned: true,
        recent: true,
        items: recentArt,
      });
    }
    packs.forEach((pack) => {
      const items = itemsByPack.get(pack.id) ?? [];
      if (items.length === 0) return;
      list.push({
        id: pack.id,
        name: pack.name,
        priceLabel: pack.priceLabel,
        availableUntil: pack.availableUntil,
        owned: pack.owned,
        recent: false,
        items,
      });
    });
    return list;
  }, [packs, recentArt, itemsByPack]);

  const activeId = sections.some((section) => section.id === selectedId)
    ? selectedId
    : sections[0]?.id;

  const innerWidth = Math.max(240, width - SHEET_PAD * 2);
  const columns = Math.max(
    2,
    Math.min(6, Math.floor((innerWidth + CELL_GAP) / (CELL_MIN + CELL_GAP))),
  );
  const cellWidth = Math.floor(
    (innerWidth - CELL_GAP * (columns - 1)) / columns,
  );
  const cellArt = Math.min(96, cellWidth - 16);
  const cellHeight = cellArt + 26;

  // Flatten sections into fixed-height header + grid-row items so FlatList
  // virtualizes individual rows instead of mounting a whole pack at once.
  const { rows, rowHeights, rowOffsets, headerIndex } = useMemo(() => {
    const list: TrayRow[] = [];
    const heights: number[] = [];
    const offsets: number[] = [];
    const headers = new Map<string, number>();
    let offset = 0;
    sections.forEach((section) => {
      headers.set(section.id, list.length);
      list.push({ kind: 'header', key: `h:${section.id}`, section });
      offsets.push(offset);
      heights.push(HEADER_HEIGHT);
      offset += HEADER_HEIGHT;
      for (let start = 0; start < section.items.length; start += columns) {
        const items = section.items.slice(start, start + columns);
        const last = start + columns >= section.items.length;
        const bottom = last ? SECTION_BOTTOM_PAD : CELL_GAP;
        list.push({
          kind: 'items',
          key: `r:${section.id}:${start}`,
          section,
          items,
          last,
        });
        offsets.push(offset);
        heights.push(cellHeight + bottom);
        offset += cellHeight + bottom;
      }
    });
    return { rows: list, rowHeights: heights, rowOffsets: offsets, headerIndex: headers };
  }, [sections, columns, cellHeight]);

  const listRef = useRef<FlatList<TrayRow>>(null);
  const stripRef = useRef<ScrollViewInstance | null>(null);
  const stripX = useRef(new Map<string, number>());
  const stripScrollX = useRef(0);
  const stripWidth = useRef(0);
  const [stripReady, setStripReady] = useState(false);

  // Keep the horizontal pack strip showing the pack the vertical list has
  // scrolled into — but only move it when the icon is outside the pane.
  useEffect(() => {
    if (!activeId || stripWidth.current <= 0) return;
    const x = stripX.current.get(activeId);
    if (x === undefined) return;
    const margin = 12;
    const visibleStart = stripScrollX.current;
    const visibleEnd = visibleStart + stripWidth.current;
    if (x < visibleStart + margin || x + 56 > visibleEnd - margin) {
      stripRef.current?.scrollTo({ x: Math.max(0, x - margin), animated: true });
    }
  }, [activeId, stripReady]);

  // Warm the active pack and the next few sections before their rows enter the
  // window, so a fast scroll never waits on a thumbnail download.
  useEffect(() => {
    if (!visible || sections.length === 0) return;
    const current = sections.findIndex((section) => section.id === activeId);
    const start = Math.max(0, current < 0 ? 0 : current - 1);
    prefetchPackArt(
      sections.slice(start, start + 5).flatMap((section) => section.items),
    );
  }, [visible, activeId, sections]);

  const scrollToPack = useCallback(
    (packId: string) => {
      setSelectedId(packId);
      const section = sections.find((item) => item.id === packId);
      if (section) prefetchPackArt(section.items);
      const index = headerIndex.get(packId);
      if (index !== undefined) {
        listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0 });
      }
    },
    [headerIndex, sections],
  );

  const handleItem = useCallback(
    (section: TraySection, artId: string) => {
      if (!section.recent && !section.owned) {
        onPreview(artId, section.id);
        return;
      }
      placeAndRemember(artId);
    },
    [onPreview, placeAndRemember],
  );

  const iconFor = (packId: string): PackArt | undefined => {
    const items = itemsByPack.get(packId) ?? [];
    return items.find((item) => item.kind === 'magnet') ?? items[0];
  };

  // The horizontal pack strip renders every pack icon at once.
  useEffect(() => {
    if (!visible || packs.length === 0) return;
    const icons = packs.flatMap((pack) => {
      const items = itemsByPack.get(pack.id) ?? [];
      const icon = items.find((item) => item.kind === 'magnet') ?? items[0];
      return icon ? [icon] : [];
    });
    prefetchPackArt(icons);
  }, [visible, packs, itemsByPack]);

  const syncSelection = useCallback(
    (offsetY: number) => {
      let current = sections[0]?.id;
      for (const section of sections) {
        const index = headerIndex.get(section.id);
        if (index !== undefined && (rowOffsets[index] ?? 0) <= offsetY + 24) {
          current = section.id;
        }
      }
      if (current && current !== selectedId) setSelectedId(current);
    },
    [sections, headerIndex, rowOffsets, selectedId],
  );

  const renderRow = useCallback(
    ({ item }: { item: TrayRow }) => {
      const { section } = item;
      const premium = !section.recent && !section.owned;
      if (item.kind === 'header') {
        const sub = section.recent
          ? 'Tap to add · long-press and drag to place'
          : premium
            ? 'Tap a magnet to preview it on your fridge'
            : 'Tap to add · long-press and drag to place';
        return (
          <View style={styles.sectionHeadWrap}>
            <View style={styles.sectionHeadRow}>
              <View style={styles.sectionHeadCopy}>
                <Text style={styles.sectionTitle} numberOfLines={1}>
                  {section.name}
                </Text>
                <Text style={styles.sectionSub} numberOfLines={2}>
                  {sub}
                </Text>
              </View>
              {premium ? (
                <Pressable
                  onPress={() => onOpenPack(section.id)}
                  style={styles.getBtn}
                  accessibilityRole="button"
                  accessibilityLabel={`See ${section.name} pack details`}
                >
                  <Text style={styles.getText}>
                    Get for {section.priceLabel ?? 'pack'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        );
      }
      const bottom = item.last ? SECTION_BOTTOM_PAD : CELL_GAP;
      return (
        <View style={{ height: cellHeight + bottom, paddingBottom: bottom }}>
          <View style={styles.itemRow}>
            {item.items.map((art) => (
              <TrayCell
                key={art.artId}
                art={art}
                section={section}
                size={cellArt}
                width={cellWidth}
                premium={premium}
                onItem={handleItem}
                draggable={!premium}
                dragX={dragX}
                dragY={dragY}
                onDragStart={beginDrag}
                onDragEnd={endDrag}
              />
            ))}
          </View>
        </View>
      );
    },
    [
      beginDrag,
      cellArt,
      cellHeight,
      cellWidth,
      dragX,
      dragY,
      endDrag,
      handleItem,
      onOpenPack,
    ],
  );

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({
      length: rowHeights[index] ?? 0,
      offset: rowOffsets[index] ?? 0,
      index,
    }),
    [rowHeights, rowOffsets],
  );

  // Render the sheet in the screen's own hierarchy rather than in a native
  // `Modal`. Measured on device: the exact same thumbnails scroll smoothly in
  // the shop's pack pages but stutter inside the modal, so the native modal
  // host (its own presented view controller/window) is the difference, not the
  // list content. In-tree this list behaves like any other app screen.
  const closing = useRef(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!visible) return;
    closing.current = false;
    slide.setValue(0);
    RNAnimated.timing(slide, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, slide]);

  const requestClose = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    RNAnimated.timing(slide, {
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
      {!dragArt ? (
        <Pressable
          style={styles.scrim}
          onPress={requestClose}
          accessibilityRole="button"
          accessibilityLabel="Close the decorations tray"
        />
      ) : null}
      <RNAnimated.View
        style={[
          styles.sheet,
          { transform: [{ translateY }], opacity: dragArt ? 0 : 1 },
        ]}
      >
        <LinearGradient
          colors={[colors.pine, colors.pineDeep]}
          start={{ x: 0.15, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={styles.sheetDecor}>
          <View style={[styles.decoBlob, styles.decoGlow]} />
          <View style={[styles.decoBlob, styles.decoGold]} />
        </View>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.title}>Decorate</Text>
          <Pressable
            onPress={openShop}
            style={styles.shopBtn}
            accessibilityRole="button"
            accessibilityLabel="Shop for packs"
          >
            <MaterialCommunityIcons name="shopping-outline" size={16} color={colors.ink} />
            <Text style={styles.shopText}>Shop</Text>
          </Pressable>
          <Pressable onPress={requestClose} hitSlop={8} style={styles.doneBtn}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </View>

        <ScrollView
          ref={stripRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.packStrip}
          style={styles.packStripScroll}
          scrollEventThrottle={16}
          onScroll={(event) => {
            stripScrollX.current = event.nativeEvent.contentOffset.x;
          }}
          onLayout={(event) => {
            stripWidth.current = event.nativeEvent.layout.width;
            if (!stripReady && event.nativeEvent.layout.width > 0) setStripReady(true);
          }}
        >
          {recentArt.length > 0 ? (
            <Pressable
              onPress={() => scrollToPack('recent')}
              onLayout={(event) => {
                stripX.current.set('recent', event.nativeEvent.layout.x);
              }}
              style={[styles.packIcon, activeId === 'recent' && styles.packIconActive]}
              accessibilityRole="button"
              accessibilityLabel="Recently used"
              accessibilityState={{ selected: activeId === 'recent' }}
            >
              <MaterialCommunityIcons name="history" size={26} color={colors.ink} />
            </Pressable>
          ) : null}
          {packs
            .filter((pack) => (itemsByPack.get(pack.id)?.length ?? 0) > 0)
            .map((pack) => {
              const icon = iconFor(pack.id);
              const active = activeId === pack.id;
              return (
                <Pressable
                  key={pack.id}
                  onPress={() => scrollToPack(pack.id)}
                  onLayout={(event) => {
                    stripX.current.set(pack.id, event.nativeEvent.layout.x);
                  }}
                  style={[styles.packIcon, active && styles.packIconActive]}
                  accessibilityRole="button"
                  accessibilityLabel={`${pack.name}${pack.owned ? '' : ', premium'}`}
                  accessibilityState={{ selected: active }}
                >
                  {icon ? (
                    <MagnetArt art={icon} size={34} static />
                  ) : (
                    <Text style={styles.packIconFallback}>{pack.name.slice(0, 1)}</Text>
                  )}
                  {!pack.owned ? (
                    <View style={styles.packStar} pointerEvents="none">
                      <MaterialCommunityIcons name="star" size={9} color={colors.ink} />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
        </ScrollView>

        {sections.length > 0 ? (
          <FlatList
            ref={listRef}
            data={rows}
            keyExtractor={(row) => row.key}
            renderItem={renderRow}
            getItemLayout={getItemLayout}
            initialScrollIndex={Math.max(0, headerIndex.get(activeId ?? '') ?? 0)}
            onMomentumScrollEnd={(event) =>
              syncSelection(event.nativeEvent.contentOffset.y)
            }
            onScrollEndDrag={(event) =>
              syncSelection(event.nativeEvent.contentOffset.y)
            }
            onScrollToIndexFailed={(info) => {
              listRef.current?.scrollToOffset({
                offset: rowOffsets[info.index] ?? 0,
                animated: true,
              });
            }}
            key={`packs-${columns}`}
            style={styles.sectionList}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            initialNumToRender={8}
            maxToRenderPerBatch={8}
            updateCellsBatchingPeriod={32}
            windowSize={7}
            removeClippedSubviews={Platform.OS === 'android'}
          />
        ) : (
          <View style={styles.emptyWrap}>
            <Text style={styles.empty}>Your magnet tray is empty.</Text>
            <Pressable
              onPress={openShop}
              style={styles.emptyShop}
              accessibilityRole="button"
              accessibilityLabel="Shop for packs"
            >
              <Text style={styles.emptyShopText}>Shop packs</Text>
            </Pressable>
          </View>
        )}

      </RNAnimated.View>
      {dragArt ? (
        <Reanimated.View
          pointerEvents="none"
          style={[styles.dragGhost, ghostStyle]}
        >
          <MagnetArt art={dragArt} size={DRAG_SIZE} />
        </Reanimated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  dragGhost: { position: 'absolute', top: 0, left: 0 },
  scrim: { flex: 1, backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: colors.pine,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: SHEET_PAD,
    paddingBottom: 14,
    height: '78%',
    maxHeight: 720,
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
  decoGlow: {
    width: 220,
    height: 220,
    top: -100,
    right: -70,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  decoGold: {
    width: 180,
    height: 180,
    bottom: -80,
    left: -60,
    backgroundColor: 'rgba(241, 216, 118, 0.14)',
  },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.onPineFaint,
    marginTop: 10,
    marginBottom: 10,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: {
    flex: 1,
    fontFamily: fonts.hand.bold,
    fontSize: 34,
    lineHeight: 36,
    color: colors.onPine,
  },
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
  doneText: { fontFamily: fonts.ui.bold, fontSize: 15, color: colors.brandYellow },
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
    color: colors.onPineSoft,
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
  premiumTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.brandYellow,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  premiumText: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 10,
    color: colors.ink,
  },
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
    paddingVertical: 4,
  },
  cellLabel: {
    fontFamily: fonts.ui.semibold,
    fontSize: 11,
    color: colors.onPine,
    paddingHorizontal: 4,
    maxWidth: '100%',
    textAlign: 'center',
  },
  cellStar: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.brandYellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  packStripScroll: { flexGrow: 0, marginTop: 4 },
  packStrip: { gap: 8, paddingVertical: 6, paddingRight: 8 },
  packIcon: {
    width: 56,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  packIconActive: {
    backgroundColor: 'rgba(169, 207, 178, 0.26)',
  },
  packIconFallback: {
    fontFamily: fonts.hand.bold,
    fontSize: 22,
    color: colors.ink,
  },
  packStar: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.brandYellow,
    borderWidth: 1,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  packPaneHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  packPaneCopy: { flex: 1, minWidth: 0 },
  packPaneTitle: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 21,
    lineHeight: 25,
    color: colors.ink,
  },
  packPaneSub: {
    marginTop: 1,
    fontFamily: fonts.ui.semibold,
    fontSize: 12,
    color: colors.inkSoft,
  },
  getBtn: {
    minHeight: 40,
    borderRadius: 999,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandYellow,
    shadowColor: colors.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  getText: { fontFamily: fonts.ui.extraBold, fontSize: 13, color: colors.ink },
  sectionList: { flex: 1, marginTop: 2 },
  sectionHeadWrap: { paddingTop: 6, paddingBottom: 10 },
  sectionHeadRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemRow: { flexDirection: 'row', gap: CELL_GAP },
  sectionHeadCopy: { flex: 1, minWidth: 0 },
  sectionTitle: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 19,
    lineHeight: 23,
    color: colors.onPine,
  },
  sectionSub: {
    marginTop: 1,
    fontFamily: fonts.ui.semibold,
    fontSize: 11.5,
    lineHeight: 14,
    color: colors.onPineSoft,
  },
  itemScroll: { flex: 1, marginTop: 2 },
  itemGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: CELL_GAP,
    paddingBottom: 8,
  },
});
