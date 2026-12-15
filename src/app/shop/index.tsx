import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { setStatusBarStyle } from 'expo-status-bar';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { colors, fonts } from '../../theme';
import { useSession } from '../../store/session';
import { useToast } from '../../store/toast';
import { useMyBoards } from '../../hooks/useBoards';
import { prefetchPackArt } from '../../lib/packAssets';
import { invalidateTrayOwnership } from '../../lib/trayCache';
import { recallBoard } from '../../lib/lastBoard';
import { canUseStore } from '../../lib/purchaseGate';
import { boardCanUseMany, friendlyMessage, getPacks, getShop, syncPurchases } from '../../lib/api';
import {
  configureStore,
  getStorePrices,
  isStoreConfigured,
  purchaseProduct,
  restorePurchases,
  type StorePrice,
} from '../../lib/purchases';
import {
  SHOP_RENDERER,
  bundleSavingPercent,
  deviceRegion,
  isFreePack,
  readShopCache,
  writeShopCache,
} from '../../lib/shop';
import { CollectionOffer } from '../../components/shop/CollectionOffer';
import { FilterChips, type ShopFilter } from '../../components/shop/FilterChips';
import { ShopPackCard, type ShopCardState } from '../../components/shop/ShopPackCard';
import { pricingFor, pricingVisible, type PackPricing } from '../../components/shop/pricing';
import type { Board, ShopCardArt, ShopData, ShopPack } from '../../types';

function storeError(e: unknown): string {
  if (e instanceof Error) {
    if (e.message === 'store_unavailable') return "Purchases aren't available in this build.";
    if (e.message === 'product_unavailable') return "This pack isn't in the store yet.";
    if (e.message === 'store_identity') {
      return "Couldn't confirm your account for purchases. Please try again.";
    }
  }
  return friendlyMessage(e);
}

const EMPTY_PRICES = new Map<string, StorePrice>();

type ShopRow =
  | { kind: 'bundle'; key: string }
  | { kind: 'filters'; key: string }
  | { kind: 'sectionHead'; key: string; title: string }
  | { kind: 'gridRow'; key: string; packs: ShopPack[]; last: boolean }
  | { kind: 'rowSection'; key: string; title: string; packs: ShopPack[] }
  | { kind: 'empty'; key: string }
  | { kind: 'footer'; key: string };

export default function ShopScreen() {
  const user = useSession((s) => s.user);
  const status = useSession((s) => s.status);
  const showToast = useToast((s) => s.show);
  const { boards } = useMyBoards();
  const params = useLocalSearchParams<{ boardId?: string }>();
  const region = useMemo(() => deviceRegion(), []);
  const { width, fontScale } = useWindowDimensions();
  const storeConfigured = isStoreConfigured();

  const [data, setData] = useState<ShopData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [priceResult, setPriceResult] = useState<{ key: string; map: Map<string, StorePrice> }>({
    key: '',
    map: EMPTY_PRICES,
  });
  const [ownership, setOwnership] = useState<{
    forData: ShopData | null;
    map: Record<string, boolean>;
  }>({ forData: null, map: {} });
  const [filter, setFilter] = useState('all');
  const [busyPack, setBusyPack] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [rememberedBoardId, setRememberedBoardId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('dark');
      return () => setStatusBarStyle('light');
    }, []),
  );

  // Pick the board that owns the "Use / In use" state. A board passed by the
  // tray wins; otherwise remember the last opened fridge.
  useEffect(() => {
    let alive = true;
    void recallBoard().then((id) => {
      if (alive) setRememberedBoardId(id);
    });
    return () => {
      alive = false;
    };
  }, []);

  const effectiveBoardId = useMemo(() => {
    if (params.boardId && boards.some((b) => b.id === params.boardId)) return params.boardId;
    if (rememberedBoardId && boards.some((b) => b.id === rememberedBoardId)) {
      return rememberedBoardId;
    }
    return boards[0]?.id ?? null;
  }, [params.boardId, boards, rememberedBoardId]);

  const selectedBoard: Board | null = boards.find((b) => b.id === effectiveBoardId) ?? null;

  useEffect(() => {
    if (user?.id) void configureStore(user.id);
  }, [user?.id]);

  // Cache first, then refresh (PRD §9.1).
  useEffect(() => {
    if (status !== 'ready' || !user?.id) return;
    let alive = true;
    void (async () => {
      const cached = await readShopCache(user.id, region, selectedBoard?.id ?? null);
      if (!alive) return;
      if (cached) {
        setData(cached);
        setLoading(false);
      }
      try {
        // Shop rows carry the price/ownership for the selected board; the
        // pack rows carry the paper specs used by each card's mini preview.
        const [fresh, catalog] = await Promise.all([
          getShop(SHOP_RENDERER, region, selectedBoard?.id ?? null),
          getPacks().catch(() => []),
        ]);
        if (!alive) return;
        const specById = new Map(catalog.map((pack) => [pack.id, pack.spec]));
        const enriched = {
          ...fresh,
          packs: fresh.packs.map((pack) => {
            const spec = specById.get(pack.id);
            if (!spec) return pack;
            return {
              ...pack,
              papers: Array.isArray(spec.papers) && spec.papers.length > 0 ? spec.papers : undefined,
              holder: typeof spec.holder === 'string' ? spec.holder : undefined,
              holders: Array.isArray(spec.holders) ? spec.holders : undefined,
              preview:
                spec.preview && typeof spec.preview === 'object' ? spec.preview : undefined,
            };
          }),
        };
        setData(enriched);
        setError(null);
        setOffline(false);
        void writeShopCache(user.id, region, enriched, selectedBoard?.id ?? null);
      } catch (e) {
        if (!alive) return;
        if (cached) {
          setOffline(true);
          setError(null);
        } else {
          setError(friendlyMessage(e));
        }
      } finally {
        if (alive) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [status, user?.id, region, reloadKey, selectedBoard?.id]);

  const productIds = useMemo(() => {
    const ids = new Set<string>();
    if (!data) return [];
    for (const pack of data.packs) {
      if (pack.storeProductId) ids.add(pack.storeProductId);
      if (pack.saleStoreProductId) ids.add(pack.saleStoreProductId);
      for (const item of pack.bundleItems) {
        if (item.storeProductId) ids.add(item.storeProductId);
        if (item.saleStoreProductId) ids.add(item.saleStoreProductId);
      }
    }
    return [...ids].sort();
  }, [data]);

  const productKey = useMemo(() => productIds.join('|'), [productIds]);
  const pricesLoading =
    storeConfigured && productIds.length > 0 && priceResult.key !== productKey;
  const prices = priceResult.key === productKey ? priceResult.map : EMPTY_PRICES;

  useEffect(() => {
    if (!storeConfigured || productIds.length === 0) return;
    let alive = true;
    void getStorePrices(productIds).then((map) => {
      if (alive) setPriceResult({ key: productKey, map });
    });
    return () => {
      alive = false;
    };
  }, [productIds, productKey, storeConfigured]);

  // Ownership starts with the server's free + entitlement flags (including
  // hidden owned packs). Purchases/restores refresh it through boardCanUse.
  const serverOwned = useMemo(() => {
    const next: Record<string, boolean> = {};
    if (!data) return next;
    for (const pack of data.packs) {
      next[pack.id] = pack.owned;
      for (const item of pack.bundleItems) {
        next[item.id] = next[item.id] || item.owned;
      }
    }
    return next;
  }, [data]);

  const owned = ownership.forData === data ? ownership.map : serverOwned;

  const refreshOwnership = useCallback(async (): Promise<Record<string, boolean>> => {
    if (!data) return {};
    const ids = new Set<string>();
    for (const pack of data.packs) {
      ids.add(pack.id);
      for (const item of pack.bundleItems) ids.add(item.id);
    }
    let next: Record<string, boolean> = {};
    if (selectedBoard) {
      try {
        next = await boardCanUseMany(selectedBoard.id, [...ids]);
      } catch {
        // Leave a failed check out of the merge; the server flags (or a later
        // poll) remain in place rather than caching "not owned".
      }
    }
    const merged: Record<string, boolean> = selectedBoard
      ? { ...serverOwned, ...next }
      : { ...serverOwned };
    // Free packs have no store entitlement; `board_can_use` only special-cases
    // starter, so keep every live free pack owned.
    for (const pack of data.packs) {
      if (!pack.storeProductId && pack.kind !== 'bundle') merged[pack.id] = true;
      for (const item of pack.bundleItems) {
        if (!item.storeProductId) merged[item.id] = true;
      }
    }
    setOwnership({ forData: data, map: merged });
    return merged;
  }, [data, selectedBoard, serverOwned]);

  /** The RevenueCat webhook lands a few seconds after the store sheet closes.
   *  Poll quietly (no extra spinner) so the cards flip to Owned as soon as the
   *  server has the entitlement, instead of needing a screen reopen. */
  const waitForEntitlements = useCallback(
    async (ids: string[]) => {
      const deadline = Date.now() + 30_000;
      for (;;) {
        const merged = await refreshOwnership();
        if (ids.every((id) => merged[id]) || Date.now() >= deadline) return;
        await new Promise((resolve) => setTimeout(resolve, 1_500));
      }
    },
    [refreshOwnership],
  );

  const visiblePacks = useMemo(() => {
    if (!data) return [] as ShopPack[];
    return data.packs.filter((pack) => {
      if (pack.kind === 'bundle' || pack.hidden) return false;
      return pricingVisible(pricingFor(pack, prices, pricesLoading));
    });
  }, [data, prices, pricesLoading]);

  const sections = useMemo(() => {
    if (!data) return [];
    return data.categories
      .map((category) => ({
        category,
        packs: visiblePacks.filter((pack) => pack.categoryId === category.id),
      }))
      .filter((section) => section.packs.length > 0);
  }, [data, visiblePacks]);

  const filters = useMemo<ShopFilter[]>(() => {
    const chips: ShopFilter[] = [{ id: 'all', label: 'All' }];
    for (const section of sections) {
      if (section.category.chipLabel) {
        chips.push({ id: section.category.id, label: section.category.chipLabel });
      }
    }
    chips.push({ id: 'owned', label: 'Owned' });
    return chips;
  }, [sections]);

  const activeFilter = filters.some((f) => f.id === filter) ? filter : 'all';

  const ownedPacks = useMemo(() => {
    if (!data) return [] as ShopPack[];
    return data.packs.filter(
      (pack) => pack.kind !== 'bundle' && (owned[pack.id] || isFreePack(pack)),
    );
  }, [data, owned]);

  const featured = useMemo(
    () => data?.packs.find((pack) => pack.kind === 'bundle' && pack.featured && !pack.hidden) ?? null,
    [data],
  );
  const bundlePricing = featured ? pricingFor(featured, prices, pricesLoading) : null;
  const bundleVisible =
    Boolean(featured && bundlePricing) &&
    Boolean(bundlePricing && (bundlePricing.loading || !bundlePricing.missing));

  const bundleItems = useMemo(() => featured?.bundleItems ?? [], [featured]);
  const ownedEvery =
    bundleItems.length > 0
      ? bundleItems.every((item) => owned[item.id] || item.owned || !item.storeProductId)
      : Boolean(featured?.bundleOf?.length && featured.bundleOf.every((id) => owned[id]));

  const bundleArtTiles = useMemo(() => {
    const fromItems = bundleItems
      .map((item) => item.cardArt[0])
      .filter((art): art is ShopCardArt => Boolean(art));
    if (fromItems.length > 0) return fromItems.slice(0, 4);
    return (featured?.bundleOf ?? [])
      .map((id) => data?.packs.find((pack) => pack.id === id)?.cardArt[0])
      .filter((art): art is ShopCardArt => Boolean(art))
      .slice(0, 4);
  }, [bundleItems, featured, data]);
  const bundleExtra = Math.max(0, bundleItems.length - bundleArtTiles.length);

  useEffect(() => {
    if (!data) return;
    prefetchPackArt(
      [
        ...data.packs.flatMap((pack) => pack.cardArt),
        ...bundleItems.flatMap((item) => item.cardArt),
      ],
      false,
    );
  }, [data, bundleItems]);

  const savingPercent = useMemo(() => {
    if (!bundlePricing?.normal) return null;
    const notOwned = bundleItems.filter(
      (item) => !(owned[item.id] || item.owned || !item.storeProductId),
    );
    if (notOwned.length === 0) return null;
    return bundleSavingPercent(
      bundlePricing.current ?? bundlePricing.normal ?? undefined,
      notOwned.map((item) => {
        return item.storeProductId ? prices.get(item.storeProductId) : undefined;
      }),
    );
  }, [bundlePricing, bundleItems, owned, prices]);

  const columns = fontScale >= 1.4 ? 1 : 2;
  const gridWidth = width - 40;
  const cardWidth = columns === 1 ? gridWidth : (gridWidth - 12) / 2;
  const rowCardWidth = Math.min(180, gridWidth * 0.46);

  const openPack = useCallback(
    (pack: ShopPack) =>
      router.push(
        selectedBoard
          ? `/shop/${pack.id}?boardId=${selectedBoard.id}`
          : `/shop/${pack.id}`,
      ),
    [selectedBoard],
  );

  const buyPack = useCallback(
    async (pack: ShopPack, pricing: PackPricing) => {
      if (!canUseStore(user)) return;
      if (!storeConfigured) {
        showToast("Purchases aren't available in this build.");
        return;
      }
      if (offline) return;
      const productId =
        pricing.sale && pack.saleStoreProductId
          ? pack.saleStoreProductId
          : pack.storeProductId;
      if (!productId) return;
      setBusyPack(pack.id);
      try {
        const result = await purchaseProduct(productId, user?.id);
        if (result === 'cancelled') return;
        showToast(`${pack.name} is yours`);
        void syncPurchases().catch(() => undefined);
        void waitForEntitlements([pack.id])
          .finally(() => invalidateTrayOwnership(selectedBoard?.id))
          .catch(() => undefined);
      } catch (e) {
        showToast(storeError(e));
      } finally {
        setBusyPack(null);
      }
    },
    [user, storeConfigured, offline, showToast, waitForEntitlements, selectedBoard?.id],
  );

  const buyBundle = async () => {
    if (!featured || !bundlePricing) return;
    if (!canUseStore(user)) return;
    if (!storeConfigured) {
      showToast("Purchases aren't available in this build.");
      return;
    }
    if (offline) return;
    const productId =
      bundlePricing.sale && featured.saleStoreProductId
        ? featured.saleStoreProductId
        : featured.storeProductId;
    if (!productId) return;
    setBusyPack(featured.id);
    try {
      const result = await purchaseProduct(productId, user?.id);
      if (result === 'cancelled') return;
      showToast(`${featured.name} is yours`);
      void syncPurchases().catch(() => undefined);
      void waitForEntitlements(bundleItems.map((item) => item.id))
        .finally(() => invalidateTrayOwnership(selectedBoard?.id))
        .catch(() => undefined);
    } catch (e) {
      showToast(storeError(e));
    } finally {
      setBusyPack(null);
    }
  };

  const restore = async () => {
    if (restoring) return;
    if (!canUseStore(user)) return;
    setRestoring(true);
    try {
      if (!storeConfigured) throw new Error('store_unavailable');
      const before = owned;
      const hadPaidOwned = Boolean(
        data?.packs.some(
          (pack) =>
            (Boolean(pack.storeProductId) && before[pack.id]) ||
            pack.bundleItems.some(
              (item) => Boolean(item.storeProductId) && before[item.id],
            ),
        ),
      );
      await restorePurchases(user?.id);
      await syncPurchases().catch(() => undefined);
      // RevenueCat's restore may only trigger a later webhook; poll long
      // enough for the entitlement to land before claiming success.
      const deadline = Date.now() + 30_000;
      let restored = false;
      for (;;) {
        const merged = await refreshOwnership();
        if (Object.keys(merged).some((id) => merged[id] && !before[id])) {
          restored = true;
          break;
        }
        if (Date.now() >= deadline) break;
        await new Promise((resolve) => setTimeout(resolve, 1_500));
      }
      invalidateTrayOwnership(selectedBoard?.id);
      showToast(
        restored || hadPaidOwned ? 'Purchases restored' : 'No purchases to restore',
      );
    } catch (e) {
      showToast(storeError(e));
    } finally {
      setRestoring(false);
    }
  };

  const stateFor = useCallback(
    (pack: ShopPack): ShopCardState => {
      if (selectedBoard?.themePack === pack.id) return 'in-use';
      if (owned[pack.id] || isFreePack(pack)) return 'owned';
      const pricing = pricingFor(pack, prices, pricesLoading);
      if (pack.saleStoreProductId && pricing.sale && pricing.normal) return 'sale';
      return 'locked';
    },
    [selectedBoard, owned, prices, pricesLoading],
  );

  const handleAction = useCallback(
    (pack: ShopPack) => {
      const state = stateFor(pack);
      if (state === 'owned' || state === 'in-use') {
        openPack(pack);
        return;
      }
      void buyPack(pack, pricingFor(pack, prices, pricesLoading));
    },
    [stateFor, openPack, buyPack, prices, pricesLoading],
  );

  const activePacks = useMemo(
    () =>
      activeFilter === 'owned'
        ? ownedPacks
        : activeFilter === 'all'
          ? visiblePacks
          : sections.find((section) => section.category.id === activeFilter)?.packs ?? [],
    [activeFilter, ownedPacks, visiblePacks, sections],
  );

  const listRows = useMemo<ShopRow[]>(() => {
    const result: ShopRow[] = [];
    if (activeFilter === 'all' && bundleVisible && featured && bundlePricing) {
      result.push({ kind: 'bundle', key: 'bundle' });
    }
    result.push({ kind: 'filters', key: 'filters' });
    const pushGrid = (title: string, packs: ShopPack[]) => {
      result.push({ kind: 'sectionHead', key: `h:${title}`, title });
      for (let start = 0; start < packs.length; start += columns) {
        result.push({
          kind: 'gridRow',
          key: `g:${title}:${start}`,
          packs: packs.slice(start, start + columns),
          last: start + columns >= packs.length,
        });
      }
    };
    if (activeFilter === 'owned') {
      if (activePacks.length > 0) pushGrid('Your packs', activePacks);
      else result.push({ kind: 'empty', key: 'empty' });
    } else if (activePacks.length === 0 || sections.length === 0) {
      result.push({ kind: 'empty', key: 'empty' });
    } else {
      const shown =
        activeFilter === 'all'
          ? sections
          : sections.filter((section) => section.category.id === activeFilter);
      shown.forEach((section) => {
        if (section.category.layout === 'row') {
          result.push({
            kind: 'rowSection',
            key: `s:${section.category.id}`,
            title: section.category.title,
            packs: section.packs,
          });
        } else {
          pushGrid(section.category.title, section.packs);
        }
      });
    }
    result.push({ kind: 'footer', key: 'footer' });
    return result;
  }, [activeFilter, bundleVisible, featured, bundlePricing, columns, activePacks, sections]);

  const renderCard = (pack: ShopPack, widthForCard: number) => (
    <ShopPackCard
      key={pack.id}
      pack={pack}
      state={stateFor(pack)}
      pricing={pricingFor(pack, prices, pricesLoading)}
      disabled={offline}
      buying={busyPack === pack.id}
      width={widthForCard}
      onOpen={openPack}
      onAction={handleAction}
    />
  );

  const renderItem = ({ item }: { item: ShopRow }) => {
    if (item.kind === 'bundle') {
      if (!featured || !bundlePricing) return null;
      return (
        <View style={styles.pad}>
          <CollectionOffer
            bundle={featured}
            pricing={bundlePricing}
            artTiles={bundleArtTiles}
            extraCount={bundleExtra}
            savingPercent={savingPercent}
            ownedEvery={ownedEvery}
            disabled={offline}
            buying={busyPack === featured.id}
            onBuy={() => void buyBundle()}
          />
        </View>
      );
    }
    if (item.kind === 'filters') {
      return (
        <FilterChips filters={filters} selected={activeFilter} onSelect={setFilter} />
      );
    }
    if (item.kind === 'sectionHead') {
      return (
        <View style={[styles.pad, styles.sectionHeadWrap]}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{item.title}</Text>
            <View style={styles.sectionRule} />
          </View>
        </View>
      );
    }
    if (item.kind === 'gridRow') {
      return (
        <View style={[styles.pad, styles.gridRow, item.last && styles.gridRowLast]}>
          {item.packs.map((pack) => renderCard(pack, cardWidth))}
        </View>
      );
    }
    if (item.kind === 'rowSection') {
      return (
        <View style={[styles.pad, styles.sectionWrap]}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{item.title}</Text>
            <View style={styles.sectionRule} />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={rowCardWidth + 12}
            snapToAlignment="start"
            contentContainerStyle={styles.rowContent}
          >
            {item.packs.map((pack) => renderCard(pack, rowCardWidth))}
          </ScrollView>
        </View>
      );
    }
    if (item.kind === 'empty') {
      return (
        <View style={styles.pad}>
          <Text style={styles.empty}>Nothing here yet.</Text>
        </View>
      );
    }
    return (
      <View style={styles.pad}>
        {data && data.hiddenForUpdate > 0 ? (
          <Text style={styles.updateLine}>
            Update the app to see {data.hiddenForUpdate} new pack
            {data.hiddenForUpdate === 1 ? '' : 's'}
          </Text>
        ) : null}
        <Text style={styles.footer}>
          One-time purchases. Shared with everyone on the board
          {Platform.OS === 'ios' ? ' and with Family Sharing' : ''}. All art is original to
          Fridge Board.
        </Text>
      </View>
    );
  };

  const header = (
    <View style={styles.header}>
      <Pressable
        onPress={() => router.back()}
        hitSlop={8}
        style={styles.headerBtn}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <Text style={styles.backGlyph}>‹</Text>
      </Pressable>
      <View style={styles.headerCopy}>
        <Text style={styles.headerTitle}>Fridge shop</Text>
        <Text style={styles.headerSub}>Pick a pack. Dress the door.</Text>
      </View>
      <Pressable
        onPress={() => void restore()}
        disabled={restoring}
        hitSlop={8}
        style={styles.restore}
        accessibilityRole="button"
        accessibilityLabel="Restore purchases"
        accessibilityState={{ disabled: restoring }}
      >
        {restoring ? (
          <ActivityIndicator size="small" color={colors.ink} />
        ) : (
          <Text style={styles.restoreText}>Restore</Text>
        )}
      </Pressable>
    </View>
  );

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.shop.skyTop, colors.shop.skyBottom]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={styles.decor}>
        <View style={[styles.blob, styles.blobPink]} />
        <View style={[styles.blob, styles.blobMint]} />
        <View style={[styles.blob, styles.blobGold]} />
        <View style={[styles.confetti, styles.confettiOne]} />
        <View style={[styles.confetti, styles.confettiTwo]} />
        <View style={[styles.confetti, styles.confettiThree]} />
      </View>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {header}
        {offline && data ? (
          <View style={styles.offline}>
            <Text style={styles.offlineText}>You’re offline.</Text>
          </View>
        ) : null}

        {loading && !data ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.ink} />
          </View>
        ) : error && !data ? (
          <View style={styles.center}>
            <Text style={styles.errorTitle}>Couldn’t load the shop. Check your connection.</Text>
            <Pressable
              onPress={() => {
                setLoading(true);
                setError(null);
                setReloadKey((key) => key + 1);
              }}
              style={styles.retry}
              accessibilityRole="button"
              accessibilityLabel="Try again"
            >
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={listRows}
            keyExtractor={(row) => row.key}
            renderItem={renderItem}
            style={styles.list}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  setReloadKey((key) => key + 1);
                }}
                tintColor={colors.ink}
              />
            }
            initialNumToRender={4}
            maxToRenderPerBatch={4}
            updateCellsBatchingPeriod={32}
            windowSize={5}
            removeClippedSubviews={Platform.OS === 'android'}
          />
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.shop.skyTop },
  safe: { flex: 1 },
  decor: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  blob: { position: 'absolute', borderRadius: 999 },
  blobPink: {
    width: 240,
    height: 240,
    top: -92,
    right: -86,
    backgroundColor: colors.shop.blobPink,
  },
  blobMint: {
    width: 280,
    height: 280,
    top: 330,
    left: -150,
    backgroundColor: colors.shop.blobMint,
  },
  blobGold: {
    width: 200,
    height: 200,
    bottom: -80,
    right: -64,
    backgroundColor: colors.shop.blobGold,
  },
  confetti: { position: 'absolute', width: 10, height: 10, borderRadius: 3, opacity: 0.55 },
  confettiOne: {
    top: 96,
    left: 26,
    backgroundColor: colors.brandYellow,
    transform: [{ rotate: '18deg' }],
  },
  confettiTwo: {
    top: 190,
    right: 26,
    width: 8,
    height: 8,
    backgroundColor: colors.accent,
    transform: [{ rotate: '-24deg' }],
  },
  confettiThree: {
    top: 470,
    left: 18,
    width: 7,
    height: 7,
    backgroundColor: colors.leaf,
    transform: [{ rotate: '32deg' }],
  },
  header: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 2,
    gap: 4,
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  backGlyph: {
    fontSize: 28,
    lineHeight: 30,
    color: colors.ink,
    marginTop: -2,
  },
  headerCopy: { flex: 1, alignItems: 'center' },
  headerTitle: {
    fontFamily: fonts.hand.bold,
    fontSize: 32,
    lineHeight: 34,
    color: colors.ink,
  },
  headerSub: {
    fontFamily: fonts.ui.semibold,
    fontSize: 12,
    color: colors.inkSoft,
    marginTop: -3,
  },
  restore: {
    minHeight: 38,
    borderRadius: 999,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  restoreText: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 13,
    color: colors.accentDeep,
  },
  offline: {
    alignSelf: 'center',
    backgroundColor: colors.ink,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 6,
  },
  offlineText: { fontFamily: fonts.ui.bold, fontSize: 13, color: colors.onPine },
  list: { flex: 1 },
  content: { paddingBottom: 28 },
  pad: { paddingHorizontal: 20 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 16 },
  errorTitle: {
    fontFamily: fonts.ui.bold,
    fontSize: 17,
    lineHeight: 23,
    color: colors.ink,
    textAlign: 'center',
  },
  retry: {
    minHeight: 48,
    borderRadius: 999,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandYellow,
  },
  retryText: { fontFamily: fonts.ui.extraBold, fontSize: 16, color: colors.ink },
  section: { marginTop: 22 },
  sectionHeadWrap: { marginTop: 22 },
  sectionWrap: { marginTop: 22 },
  gridRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  gridRowLast: { marginBottom: 0 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  sectionTitle: {
    fontFamily: fonts.hand.bold,
    fontSize: 30,
    lineHeight: 32,
    color: colors.ink,
  },
  sectionRule: {
    width: 46,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.brandYellow,
    marginTop: 6,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  rowContent: { gap: 12, paddingRight: 20 },
  empty: {
    fontFamily: fonts.ui.semibold,
    fontSize: 16,
    color: colors.inkSoft,
    paddingVertical: 36,
    textAlign: 'center',
  },
  updateLine: {
    marginTop: 24,
    fontFamily: fonts.ui.semibold,
    fontSize: 14,
    color: colors.inkSoft,
    textAlign: 'center',
  },
  footer: {
    marginTop: 18,
    fontFamily: fonts.ui.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.inkSoft,
    textAlign: 'center',
  },
});
