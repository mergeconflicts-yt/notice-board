import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  AppState,
  useWindowDimensions,
  type ViewInstance,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setStatusBarStyle } from 'expo-status-bar';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  boardColors,
  colors,
  darkDoors,
  doorInk,
  doorSoft,
  doorTint,
  fonts,
  onTint,
  onTintSoft,
} from '../../../theme';
import { BoardSection, DisplacedMove } from '../../../components/BoardSection';
import { PinnedStrip } from '../../../components/PinnedStrip';
import { FridgeDoor } from '../../../components/FridgeDoor';
import { MemberDot } from '../../../components/MemberDot';
import { AddNoteSheet, NoteDraft } from '../../../components/AddNoteSheet';
import { BoardSwitcher } from '../../../components/BoardSwitcher';
import { MagnetLayer, MAGNET_SIZE } from '../../../components/MagnetLayer';
import { MagnetArt } from '../../../components/MagnetArt';
import { DecorationsTray } from '../../../components/DecorationsTray';
import { useBoard, randomId } from '../../../hooks/useBoard';
import { useDecorations } from '../../../hooks/useDecorations';
import { useSession } from '../../../store/session';
import { useToast } from '../../../store/toast';
import { usePapers } from '../../../store/papers';
import { friendlyMessage, getPackDetail, keepLonger as apiKeepLonger, uploadPhoto } from '../../../lib/api';
import { cachedPhotoUri, dropCachedPhoto } from '../../../lib/photoCache';
import { rememberBoard } from '../../../lib/lastBoard';
import { consumeLaunchAutoOpen } from '../../../lib/launchAutoOpen';
import { consumePinReveal } from '../../../lib/pinReveal';
import { SHOP_RENDERER } from '../../../lib/shop';
import { holderStylesForSpec, type HolderStyle } from '../../../components/Pin';
import { REF_W } from '../../../utils/layout';
import type { BoardLayout } from '../../../utils/layout';
import { ItemWithAuthor, Magnet, PackSpecDoor } from '../../../types';

/** Share of the board height reserved for the pinned-forever strip. */
const PINNED_FLEX = 3.2;
const REST_FLEX = 7;

/** Fingerprint of a post draft: two submits may share a client id only when
 *  they are the same type with the same content. */
function draftKey(draft: NoteDraft): string {
  return JSON.stringify({
    t: draft.type,
    b: draft.body,
    ti: draft.title,
    e: draft.eventAt,
    p: draft.place,
    u: draft.photoUri,
    entries: draft.entries,
    pinned: draft.pinned,
    keepExtra: draft.keepExtra,
    paper: draft.paperStyle,
  });
}

export default function BoardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const boardId = id as string;
  const me = useSession((s) => s.user);
  const insets = useSafeAreaInsets();
  // Cream doors need dark status icons; the app default is light (pine
  // screens), so restore light when leaving for pine screens.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('dark');
      return () => setStatusBarStyle('light');
    }, []),
  );
  const {
    board,
    members,
    items,
    entries,
    loading,
    error,
    reload,
    createItem,
    moveItem,
    removeItem,
    restoreItem,
  } = useBoard(boardId);
  const decorations = useDecorations(boardId);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [decorateMode, setDecorateMode] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [pendingMagnetArtId, setPendingMagnetArtId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [magnetPreview, setMagnetPreview] = useState<{
    artId: string;
    packId: string;
  } | null>(null);
  const { width: screenW } = useWindowDimensions();

  // A pack item preview is a temporary look, not a placement.
  useEffect(() => {
    if (!magnetPreview) return;
    const timer = setTimeout(() => setMagnetPreview(null), 8000);
    return () => clearTimeout(timer);
  }, [magnetPreview]);
  // Width of the empty main door, so door-anchored magnets still render when
  // there are no notes (and therefore no BoardSection canvas).
  const [emptyDoorW, setEmptyDoorW] = useState(0);
  // Kitchen uses gingham tape, Starter uses round magnets, etc.
  const [holderStyle, setHolderStyle] = useState<HolderStyle>('magnet');

  // Refresh the composer's paper palette whenever the board is focused (a pack
  // may have been bought in the shop while this screen stayed mounted).
  useFocusEffect(
    useCallback(() => {
      void usePapers.getState().load(boardId, 0);
    }, [boardId]),
  );

  useEffect(() => {
    const packId = board?.themePack ?? 'starter';
    let alive = true;
    void getPackDetail(packId, SHOP_RENDERER, null)
      .then((detail) => {
        if (alive && detail) {
          setHolderStyle(holderStylesForSpec(detail.pack.spec)[0] ?? 'magnet');
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [board?.themePack]);

  // Door finish is its own owner-set field; NULL means the board colour.
  const [doorSpec, setDoorSpec] = useState<{
    packId: string;
    door: PackSpecDoor | null;
  } | null>(null);
  useEffect(() => {
    const packId = board?.doorPack;
    if (!packId) return;
    let alive = true;
    void getPackDetail(packId, SHOP_RENDERER, null)
      .then((detail) => {
        if (alive) setDoorSpec({ packId, door: detail?.pack.spec.door ?? null });
      })
      .catch(() => {
        if (alive) setDoorSpec({ packId, door: null });
      });
    return () => {
      alive = false;
    };
  }, [board?.doorPack]);

  const activePackDoor =
    board?.doorPack && doorSpec?.packId === board.doorPack
      ? doorSpec.door
      : null;
  const doorTintOverride =
    board && activePackDoor ? doorTint(board.color, activePackDoor) : undefined;
  const doorInkColor =
    activePackDoor && doorTintOverride
      ? activePackDoor.titleInk ?? onTint(doorTintOverride.base)
      : doorInk(board?.color ?? 'sage');
  const doorSoftColor =
    activePackDoor && doorTintOverride
      ? onTintSoft(doorTintOverride.base)
      : doorSoft(board?.color ?? 'sage');
  const darkDoor =
    activePackDoor && doorTintOverride
      ? onTint(doorTintOverride.base) === colors.onPine
      : darkDoors.has(board?.color ?? 'sage');
  const emptyLayout = useMemo(() => new Map(), []);
  // Tapping a magnet selects it (shows ×); tapping anywhere else clears it.
  const [selectedMagnet, setSelectedMagnet] = useState<string | null>(null);
  const [entering, setEntering] = useState<Set<string>>(() => new Set());
  // Just-posted item to reveal once (BoardSection scrolls unpinned posts
  // into view, PinnedStrip scrolls pinned ones sideways, then each reports
  // back so this clears). Pinning an existing note in the viewer records a
  // request picked up here on return.
  const [focusId, setFocusId] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      const pinned = consumePinReveal();
      if (pinned) setFocusId(pinned);
    }, []),
  );
  // Same for a freshly placed magnet (dropped near the door top, which can
  // be off-screen when scrolled deep). Moves need none — the finger is
  // already there.
  const [magnetFocus, setMagnetFocus] = useState<{ x: number; y: number } | null>(null);
  const clearFocus = useCallback(() => {
    setFocusId(null);
    setMagnetFocus(null);
  }, []);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [dragActive, setDragActive] = useState(false);
  const [deleteHover, setDeleteHover] = useState(false);
  // Whether the held note may be deleted by me (its author or a fridge
  // owner): controls the delete FAB. Re-checked on drop.
  const [canDeleteDrag, setCanDeleteDrag] = useState(false);
  // Bumped when a delete drop fails, so the held note snaps back instead of
  // staying under the finger at the delete zone.
  const [resetKey, setResetKey] = useState(0);
  // Last finger position (window coords) and the delete FAB's window rect,
  // used to decide whether a drop lands on delete.
  const fingerRef = useRef<{ x: number; y: number } | null>(null);
  const deleteRectRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const deleteFabRef = useRef<ViewInstance | null>(null);
  // Latest main-door layout, captured from the overlay ctx each render so a
  // note drop can translate legacy note-attached magnets into door coords.
  const layoutRef = useRef<BoardLayout | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const firstLoadRef = useRef(true);
  // A failed post keeps its client id + uploaded path, so retrying reuses them
  // instead of creating a second item (post_item is idempotent on p_id).
  // The reuse is keyed to the exact draft: a *different* post must get a
  // fresh id, or its content would be silently dropped onto the old one.
  const pendingDraftRef = useRef<{
    id: string;
    photoPath: string | null;
    photoUri: string | null;
    key: string;
  } | null>(null);

  const openItem = (item: ItemWithAuthor) => {
    setSelectedMagnet(null);
    router.push(`/board/${boardId}/note/${item.id}`);
  };

  // Remember this board so a returning launch reopens it (see index.tsx).
  // Mounting any board also consumes the one-shot launch auto-open.
  useEffect(() => {
    consumeLaunchAutoOpen();
    void rememberBoard(boardId);
  }, [boardId]);

  // Two board regions: pinned-forever posts up top (30%), everything else below.
  const pinnedItems = useMemo(() => items.filter((i) => i.pinned), [items]);
  const restItems = useMemo(() => items.filter((i) => !i.pinned), [items]);

  // --- Decorations (magnets) -----------------------------------------------
  const artById = useMemo(
    () => new Map(decorations.art.map((a) => [a.artId, a] as const)),
    [decorations.art],
  );
  // Magnet moderation mirrors the server (remove_magnet): the placer or a
  // board owner may take a magnet off, so orphaned magnets (placer gone) can
  // never become permanent or squat the 24-magnet cap.
  const canRemoveMagnet = useCallback(
    (m: { placedBy: string | null }) =>
      (me?.id != null && m.placedBy === me.id) ||
      members.some((mm) => mm.userId === me?.id && mm.role === 'owner'),
    [me, members],
  );
  // Only magnets on the main door render here: door-anchored ones plus legacy
  // note-attached ones on a main-door note (new drops never attach, and a
  // moved/removed note lets its magnets fall to the door).
  const restItemIds = useMemo(() => new Set(restItems.map((i) => i.id)), [restItems]);
  const doorMagnets = useMemo(
    () => decorations.magnets.filter((m) => m.itemId === null || restItemIds.has(m.itemId)),
    [decorations.magnets, restItemIds],
  );

  const handlePlaceMagnet = useCallback(
    (artId: string) => {
      // Drop near the top of the main door, fanned out a little — and
      // remember where, so the door scrolls the fresh magnet into view.
      const x = 0.25 + Math.random() * 0.5;
      const y = 40 + Math.random() * 120;
      // `place` adds the optimistic magnet synchronously, then persists in the
      // background. Close the tray right away so the tap feels instant instead
      // of waiting for the server round-trip.
      const pending = decorations.place({
        artId,
        x,
        y,
        itemId: null,
        rotation: Math.round((Math.random() * 20 - 10) * 10) / 10,
      });
      setSelectedMagnet(null);
      setTrayOpen(false);
      setDecorateMode(false);
      setMagnetFocus({ x, y });
      void pending.catch(() => {});
    },
    [decorations],
  );

  const handlePickForPlacement = useCallback(
    (artId: string) => {
      setPendingMagnetArtId(artId);
      setSelectedMagnet(null);
      setTrayOpen(false);
      setDecorateMode(false);
      const label = artById.get(artId)?.label ?? 'magnet';
      useToast.getState().show(
        `Tap the fridge to place “${label}”`,
        {
          label: 'Cancel',
          onPress: () => {
            setPendingMagnetArtId(null);
            setTrayOpen(true);
            setDecorateMode(true);
          },
        },
        30000,
      );
    },
    [artById],
  );

  const handlePlaceAt = useCallback(
    (x: number, y: number) => {
      if (!pendingMagnetArtId) return;
      const artId = pendingMagnetArtId;
      setPendingMagnetArtId(null);
      useToast.getState().hide();
      void decorations
        .place({
          artId,
          x: Math.min(1, Math.max(0, x)),
          y: Math.max(0, y),
          itemId: null,
          rotation: Math.round((Math.random() * 20 - 10) * 10) / 10,
        })
        .catch(() => {});
    },
    [decorations, pendingMagnetArtId],
  );

  const handleMoveMagnet = useCallback(
    (m: Magnet, x: number, y: number, itemId: string | null) => {
      void decorations.move(m, x, y, itemId).catch(() => {});
    },
    [decorations],
  );

  const handleTapMagnet = useCallback(
    (m: Magnet) => {
      const label = artById.get(m.artId)?.label ?? 'Magnet';
      const placer = members.find((mm) => mm.userId === m.placedBy)?.user.displayName;
      const parts = [m.giftNote ? `${label} · ${m.giftNote}` : label, placer ? `added by ${placer}` : null];
      useToast.getState().show(parts.filter(Boolean).join(' · '));
    },
    [artById, members],
  );

  const handleOpenUnder = useCallback(
    (itemId: string) => router.push(`/board/${boardId}/note/${itemId}`),
    [boardId],
  );

  // Animate freshly-arrived items, ignoring the first paint.
  useEffect(() => {
    const ids = new Set(items.map((i) => i.id));
    if (firstLoadRef.current) {
      firstLoadRef.current = false;
      seenIdsRef.current = ids;
      return;
    }
    const added = items.filter((i) => !seenIdsRef.current.has(i.id));
    seenIdsRef.current = ids;
    if (added.length > 0) setEntering(new Set(added.map((i) => i.id)));
  }, [items]);

  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Paths we've already tried to resolve, so a failure isn't retried until
  // the periodic/foreground refresh.
  const attemptedRef = useRef<Set<string>>(new Set());

  /** Apply resolved photo URIs, returning the SAME object when nothing
   *  changed — a new identity would re-run the effect below and spin forever
   *  on a null result. URIs are stable `file://` cache hits
   *  (src/lib/photoCache.ts), so refreshes never flicker or re-download. */
  const applyUrls = useCallback(
    (pairs: (readonly [string, string | null])[]) => {
      setPhotoUrls((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [path, url] of pairs) {
          if (url && next[path] !== url) {
            next[path] = url;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    },
    [],
  );

  const signPaths = useCallback(
    async (paths: string[], force = false) => {
      const unique = [...new Set(paths)].filter((p) => force || !attemptedRef.current.has(p));
      if (unique.length === 0) return;
      for (const p of unique) attemptedRef.current.add(p);
      const pairs = await Promise.all(
        unique.map(async (path) => [path, await cachedPhotoUri(path)] as const),
      );
      applyUrls(pairs);
    },
    [applyUrls],
  );

  // Resolve only photos we don't already have a URI for and haven't already tried,
  // so a live update never refetches (or flickers) images, and a null result
  // (offline / missing file) doesn't loop.
  useEffect(() => {
    const toTry = items
      .map((i) => i.photoPath)
      .filter(
        (p): p is string => !!p && !(p in photoUrls) && !attemptedRef.current.has(p),
      );
    if (toTry.length === 0) return;
    for (const p of toTry) attemptedRef.current.add(p);
    // No cancelled/`alive` guard: applyUrls is a functional update, so letting
    // a batch land after `items` changed is safe. Discarding it (as before)
    // left those paths marked tried forever, so they stayed blank.
    void (async () => {
      const pairs = await Promise.all(
        toTry.map(async (path) => [path, await cachedPhotoUri(path)] as const),
      );
      applyUrls(pairs);
    })();
  }, [items, photoUrls, applyUrls]);

  // Cached URIs are stable disk files, so re-resolving is a cheap hit; run it
  // periodically and on foreground (which also retries previously failed paths
  // and recovers from an OS cache purge).
  useEffect(() => {
    const refreshAll = () => {
      attemptedRef.current.clear();
      void signPaths(
        itemsRef.current.filter((i) => i.photoPath).map((i) => i.photoPath as string),
        true,
      );
    };
    const timer = setInterval(refreshAll, 45 * 60 * 1000);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') refreshAll();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [signPaths]);

  const measureDeleteFab = () => {
    try {
      const node = deleteFabRef.current as unknown as {
        measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
      } | null;
      node?.measureInWindow?.((x, y, w, h) => {
        deleteRectRef.current = { x, y, w, h };
      });
    } catch {
      // measure can throw during unmount — the last known rect is fine.
    }
  };

  /** Whether a window point lands on the delete FAB (with generous padding). */
  const isOverDelete = (x: number, y: number) => {
    const r = deleteRectRef.current;
    if (!r) return false;
    const PAD = 24;
    return x >= r.x - PAD && x <= r.x + r.w + PAD && y >= r.y - PAD && y <= r.y + r.h + PAD;
  };

  const handleDragStart = (item: ItemWithAuthor) => {
    setSelectedMagnet(null);
    setDragActive(true);
    setDeleteHover(false);
    fingerRef.current = null;
    // The delete FAB is author-or-owner only (the server enforces the same
    // rule): everyone else just moves the note. Former-member posts
    // (createdBy NULL) are owner-only.
    setCanDeleteDrag(
      (me?.id != null && item.createdBy === me.id) ||
        members.some((m) => m.userId === me?.id && m.role === 'owner'),
    );
    // The FAB mounts with the drag: measure once it's laid out.
    setTimeout(measureDeleteFab, 50);
  };

  const handleDragUpdate = (_item: ItemWithAuthor, x: number, y: number) => {
    fingerRef.current = { x, y };
    setDeleteHover((prev) => {
      const over = isOverDelete(x, y);
      return prev === over ? prev : over;
    });
  };

  // A drag ended without a real move (long-press in place): nothing to persist.
  const handleDragEnd = () => {
    setDragActive(false);
    setDeleteHover(false);
    setCanDeleteDrag(false);
    fingerRef.current = null;
  };

  // Magnets are independent of notes: legacy magnets still attached to a
  // note are converted to door coords at their current on-screen spot, so
  // the note can move (or be removed) without dragging its stickers along.
  // Drops never attach (see magnetDropTarget), so this population only shrinks.
  const detachMagnetsFrom = (itemId: string) => {
    const layout = layoutRef.current;
    if (!layout) return;
    for (const m of decorations.magnets) {
      if (m.itemId !== itemId) continue;
      const p = layout.get(itemId);
      if (!p) continue;
      const x = Math.min(1, Math.max(0, p.x + m.x * p.w));
      const y = Math.max(0, p.y + m.y);
      void decorations.move(m, x, y, null).catch(() => {});
    }
  };

  // A held note was dropped: over the delete FAB it removes the post (with
  // Undo) and the others glide back; otherwise it persists the new spot plus
  // every note the drop displaced (they made way live, so they stay).
  const handleDrop = (
    item: ItemWithAuthor,
    x: number,
    y: number,
    others: DisplacedMove[] = [],
  ) => {
    setDragActive(false);
    setDeleteHover(false);
    setCanDeleteDrag(false);
    const finger = fingerRef.current;
    fingerRef.current = null;
    if (finger && canDeleteDrag && isOverDelete(finger.x, finger.y)) {
      const snapshot = item;
      detachMagnetsFrom(item.id);
      removeItem(item)
        .then(() => {
          useToast.getState().show('Removed', {
            label: 'Undo',
            onPress: () => restoreItem(snapshot).catch(() => {}),
          });
        })
        .catch(() => {
          setResetKey((k) => k + 1);
        });
      return;
    }
    detachMagnetsFrom(item.id);
    moveItem(item, x, y).catch(() => {});
    for (const o of others) {
      detachMagnetsFrom(o.item.id);
      moveItem(o.item, o.x, o.y).catch(() => {});
    }
  };

  const handleAdd = async (draft: NoteDraft) => {
    setSubmitting(true);
    const pending = pendingDraftRef.current;
    // Same draft retried (e.g. a lost response): keep its id/path. Anything
    // else is a new post and gets a fresh id.
    const reuse = pending !== null && pending.key === draftKey(draft);
    const itemId = reuse ? pending.id : randomId();
    let photoPath: string | null = null;
    if (draft.type === 'photo' && draft.photoUri) {
      if (reuse && pending.photoPath && pending.photoUri === draft.photoUri) {
        photoPath = pending.photoPath;
      } else {
        try {
          photoPath = await uploadPhoto(boardId, itemId, draft.photoUri);
          // The bytes at this path are brand-new (or freshly overwritten on
          // retry): drop any cached file so the board renders them, not a
          // stale copy from an earlier attempt.
          await dropCachedPhoto(photoPath);
        } catch (e) {
          // The upload isn't routed through useBoard, so surface its error here.
          useToast.getState().show(friendlyMessage(e));
          setSubmitting(false);
          return;
        }
      }
    }
    pendingDraftRef.current = { id: itemId, photoPath, photoUri: draft.photoUri, key: draftKey(draft) };
    try {
      await createItem({
        id: itemId,
        boardId,
        type: draft.type,
        color: draft.color,
        paperStyle: draft.paperStyle,
        body: draft.body || null,
        title: draft.title || null,
        eventAt: draft.eventAt,
        place: draft.place || null,
        photoPath,
        pinned: draft.pinned,
        entries: draft.type === 'list' ? draft.entries : undefined,
      });
      // Extra keep time the composer asked for: one Keep application per +7d.
      // Pinned and list posts are excluded — the server keeps pinned items
      // forever and rejects Keep for lists.
      if (draft.keepExtra > 0 && !draft.pinned && draft.type !== 'list') {
        for (let i = 0; i < draft.keepExtra; i++) {
          try {
            await apiKeepLonger(itemId);
          } catch (e) {
            useToast.getState().show(friendlyMessage(e));
            break;
          }
        }
      }
      pendingDraftRef.current = null;
      setFocusId(itemId);
      setSheetOpen(false);
    } catch {
      // createItem already surfaced the error via useBoard; keep the pending
      // entry so an unchanged retry doesn't duplicate the post or re-upload.
    } finally {
      setSubmitting(false);
    }
  };

  const handleSheetClose = () => {
    // Dismissing the composer abandons the draft: a later post must not reuse
    // a stale id/path.
    pendingDraftRef.current = null;
    setSheetOpen(false);
  };

  const previewArt = magnetPreview
    ? decorations.art.find((art) => art.artId === magnetPreview.artId) ?? null
    : null;
  const previewSize = Math.round(
    MAGNET_SIZE * (Math.max(0, screenW - 28) / REF_W),
  );

  if (loading && !board) {
    return (
      <View style={[styles.safe, { backgroundColor: colors.background }]}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      </View>
    );
  }

  if (!board) {
    if (error) {
      // A failed load is not a missing board — offer a retry instead of
      // claiming the board is gone.
      return (
        <View style={[styles.safe, { backgroundColor: colors.background }]}>
          <View style={styles.center}>
            <Text style={styles.missingTitle}>Can’t open this fridge</Text>
            <Text style={styles.missingSub}>{error}</Text>
            <Pressable onPress={() => void reload()} style={styles.missingBtn}>
              <Text style={styles.missingBtnText}>Retry</Text>
            </Pressable>
            <Pressable onPress={() => router.replace('/')} style={styles.missingBack}>
              <Text style={styles.missingBackText}>Back to start</Text>
            </Pressable>
          </View>
        </View>
      );
    }
    return (
      <View style={[styles.safe, { backgroundColor: colors.background }]}>
        <View style={styles.center}>
          <Text style={styles.missingTitle}>This fridge is gone</Text>
          <Text style={styles.missingSub}>It may have been deleted by its owner.</Text>
          <Pressable onPress={() => router.replace('/')} style={styles.missingBtn}>
            <Text style={styles.missingBtnText}>Back to start</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const isEmpty = items.length === 0;

  return (
    <View style={[styles.safe, { backgroundColor: colors.black }]}>
      <View style={styles.sections}>
        <View style={styles.pinnedSection}>
          <FridgeDoor color={board.color} placement="top" tintOverride={doorTintOverride}>
            <View style={styles.header}>
              <Pressable
                hitSlop={8}
                onPress={() => router.dismissTo('/')}
                style={styles.homeBtn}
                accessibilityRole="button"
                accessibilityLabel="All fridges"
                testID="all-fridges"
              >
                <MaterialCommunityIcons
                  name="fridge-outline"
                  size={22}
                  color={doorSoftColor}
                />
              </Pressable>

              <Pressable
                hitSlop={8}
                onPress={() => setSwitcherOpen(true)}
                style={styles.brandBadge}
                accessibilityRole="button"
                accessibilityLabel="Switch fridges"
                testID="switch-fridges"
              >
                <Text
                  style={[
                    styles.boardName,
                    {
                      color: doorInkColor,
                      textShadowColor: darkDoor
                        ? 'rgba(0,0,0,0.45)'
                        : 'rgba(255,255,255,0.55)',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {board.name}
                </Text>
                <MaterialCommunityIcons name="chevron-down" size={16} color={doorSoftColor} />
              </Pressable>

              <Pressable
                hitSlop={8}
                onPress={() => router.push('/profile')}
                style={styles.profileBtn}
                accessibilityRole="button"
                accessibilityLabel="Your profile and settings"
              >
                <MemberDot seed={me?.id ?? 'me'} name={me?.displayName ?? 'Someone'} size={36} />
              </Pressable>
            </View>
            <View style={styles.taglineRow}>
              <Text
                style={[styles.tagline, { color: doorSoftColor }]}
                numberOfLines={1}
              >
                📌 Pin here forever
              </Text>
              {error ? (
                <Text style={styles.taglineStatus} numberOfLines={1}>
                  {error.startsWith('Offline')
                    ? '☁️ Offline · saved notes'
                    : `⚠️ ${error}`}
                </Text>
              ) : null}
            </View>

            <PinnedStrip
              items={pinnedItems}
              entries={entries}
              photoUrls={photoUrls}
              onOpen={openItem}
              doorColor={board.color}
              focusId={focusId}
              onFocusShown={clearFocus}
            />
          </FridgeDoor>
        </View>

        <View style={styles.restSection}>
          <FridgeDoor color={board.color} placement="bottom" tintOverride={doorTintOverride}>
            {isEmpty ? (
              <View
                style={styles.empty}
                onLayout={(e) => setEmptyDoorW(e.nativeEvent.layout.width)}
              >
                <Text style={styles.emptyHand}>✍️</Text>
                <Text style={[styles.emptyTitle, { color: doorInkColor }]}>Leave the first note</Text>
                <Text style={[styles.emptySub, { color: doorSoftColor }]}>Pin something up — everyone here will see it.</Text>
                <Pressable
                  onPress={() => setSheetOpen(true)}
                  style={[styles.emptyBtn, { backgroundColor: boardColors[board.color] }]}
                >
                  <Text style={[styles.emptyBtnText, { color: doorInkColor }]}>+ Add note</Text>
                </Pressable>
                {emptyDoorW > 0 ? (
                  <MagnetLayer
                    magnets={doorMagnets}
                    artById={artById}
                    layout={emptyLayout}
                    boardW={emptyDoorW}
                    scale={emptyDoorW / REF_W}
                    decorate={decorateMode}
                    selectedId={selectedMagnet}
                    onSelect={setSelectedMagnet}
                    canRemove={canRemoveMagnet}
                    onMove={handleMoveMagnet}
                    onRemove={(m) => void decorations.remove(m).catch(() => {})}
                    onTap={handleTapMagnet}
                    onOpenUnder={handleOpenUnder}
                  />
                ) : null}
                {selectedMagnet ? (
                  <Pressable
                    style={[StyleSheet.absoluteFill, { zIndex: -1 }]}
                    onPress={() => setSelectedMagnet(null)}
                  />
                ) : null}
                {pendingMagnetArtId && emptyDoorW > 0 ? (
                  <Pressable
                    style={[StyleSheet.absoluteFill, { zIndex: 10 }]}
                    onPress={(event) => {
                      const { locationX, locationY } = event.nativeEvent;
                      handlePlaceAt(
                        locationX / emptyDoorW,
                        locationY / (emptyDoorW / REF_W),
                      );
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Tap to place ${
                      artById.get(pendingMagnetArtId)?.label ?? 'magnet'
                    }`}
                  />
                ) : null}
              </View>
            ) : (
              <BoardSection
                holderStyle={holderStyle}
                items={restItems}
                entries={entries}
                photoUrls={photoUrls}
                entering={entering}
                focusId={focusId}
                focusPoint={magnetFocus}
                onFocusShown={clearFocus}
                placingLabel={
                  pendingMagnetArtId
                    ? `Tap to place ${artById.get(pendingMagnetArtId)?.label ?? 'magnet'}`
                    : null
                }
                onPlaceAt={handlePlaceAt}
                onOpen={openItem}
              onMove={handleDrop}
              onDragStart={handleDragStart}
              onDragUpdate={handleDragUpdate}
              onDragEnd={handleDragEnd}
              resetKey={resetKey}
              emptyHint="Everything else lives here."
              renderBackdrop={() =>
                selectedMagnet ? (
                  <Pressable
                    style={StyleSheet.absoluteFill}
                    onPress={() => setSelectedMagnet(null)}
                  />
                ) : null
              }
              renderOverlay={({ layout, boardW, scale }) => {
                layoutRef.current = layout;
                return (
                  <MagnetLayer
                    magnets={doorMagnets}
                    artById={artById}
                    layout={layout}
                    boardW={boardW}
                    scale={scale}
                    decorate={decorateMode}
                    selectedId={selectedMagnet}
                    onSelect={setSelectedMagnet}
                    canRemove={canRemoveMagnet}
                    onMove={handleMoveMagnet}
                    onRemove={(m) => void decorations.remove(m).catch(() => {})}
                    onTap={handleTapMagnet}
                    onOpenUnder={handleOpenUnder}
                  />
                );
              }}
              />
            )}
          </FridgeDoor>
        </View>
      </View>

      {!dragActive ? (
          <Pressable
            onPress={() => setSheetOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Add to fridge"
            style={({ pressed }) => [
              styles.composerBtn,
              { backgroundColor: colors.accent },
              pressed && styles.composerPressed,
              { bottom: insets.bottom + 20 },
            ]}
          >
            <MaterialCommunityIcons name="plus" size={32} color={colors.white} />
          </Pressable>
      ) : null}

      {!dragActive ? (
        <Pressable
          onPress={() => {
            if (pendingMagnetArtId) {
              setPendingMagnetArtId(null);
              useToast.getState().hide();
            }
            setSelectedMagnet(null);
            setDecorateMode((v) => !v);
            setTrayOpen((v) => !v);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: decorateMode }}
          accessibilityLabel={decorateMode ? 'Finish decorating' : 'Decorate the fridge'}
          testID="decorate-toggle"
          style={({ pressed }) => [
            styles.decorateFab,
            {
              bottom: insets.bottom + 20,
              backgroundColor: decorateMode ? colors.pine : colors.brandYellow,
            },
            pressed && styles.composerPressed,
          ]}
        >
          <MaterialCommunityIcons
            name={decorateMode ? 'check' : 'sticker-plus-outline'}
            size={24}
            color={decorateMode ? colors.onPine : colors.pine}
          />
        </Pressable>
      ) : null}

      {dragActive && canDeleteDrag ? (
        <View
          ref={deleteFabRef}
          collapsable={false}
          onLayout={measureDeleteFab}
          testID="delete-fab"
          accessibilityLabel="Delete note"
          style={[
            styles.deleteBtn,
            { bottom: insets.bottom + 20 },
            deleteHover && styles.deleteBtnHover,
          ]}
        >
          <MaterialCommunityIcons name="trash-can-outline" size={28} color={colors.white} />
        </View>
      ) : null}

      {magnetPreview && previewArt ? (
        <View
          pointerEvents="box-none"
          style={[styles.previewOverlay, { paddingTop: insets.top + 110 }]}
        >
          <View style={styles.previewBox}>
            <View
              style={[
                styles.previewDashed,
                {
                  width: previewSize + 24,
                  height: previewSize + 24,
                  borderColor: doorInkColor,
                },
              ]}
            >
              <MagnetArt art={previewArt} size={previewSize} />
            </View>
            <Pressable
              onPress={() => {
                const packId = magnetPreview.packId;
                setMagnetPreview(null);
                router.push(`/shop/${packId}?boardId=${boardId}`);
              }}
              style={styles.previewPill}
              accessibilityRole="button"
              accessibilityLabel="Preview pack details"
            >
              <Text style={styles.previewPillText}>Preview</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <AddNoteSheet
        visible={sheetOpen}
        boardId={boardId}
        submitting={submitting}
        onClose={handleSheetClose}
        onSubmit={handleAdd}
      />
      <BoardSwitcher
        visible={switcherOpen}
        currentBoardId={boardId}
        onClose={() => setSwitcherOpen(false)}
      />
      <DecorationsTray
        visible={trayOpen && decorateMode}
        boardId={boardId}
        art={decorations.art}
        onPlace={handlePlaceMagnet}
        onPickForPlacement={handlePickForPlacement}
        onPreview={(artId, packId) => {
          setMagnetPreview({ artId, packId });
          setTrayOpen(false);
          setDecorateMode(false);
        }}
        onOpenPack={(packId) => {
          setTrayOpen(false);
          setDecorateMode(false);
          router.push(`/shop/${packId}?boardId=${boardId}`);
        }}
        onOpenShop={() => router.push(`/shop?boardId=${boardId}`)}
        onClose={() => {
          setTrayOpen(false);
          setDecorateMode(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 44,
    height: 56,
  },
  profileBtn: { alignItems: 'center', justifyContent: 'center' },
  homeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  // Fridge brand badge: the board name embossed straight onto the door
  // enamel, like an appliance logo — uppercase, letterspaced, no plate.
  // Still tappable: opens the fridge switcher.
  brandBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginRight: 10,
    paddingVertical: 7,
  },
  boardName: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 21,
    letterSpacing: 3,
    textTransform: 'uppercase',
    color: colors.ink,
    textAlign: 'center',
    textShadowColor: 'rgba(255,255,255,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  taglineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 8,
    marginTop: 2,
    marginBottom: 6,
    paddingHorizontal: 16,
  },
  tagline: {
    flexShrink: 1,
    fontFamily: fonts.ui.regular,
    fontSize: 13,
    color: colors.inkSoft,
  },
  taglineStatus: {
    flexShrink: 1,
    backgroundColor: colors.brandYellow,
    borderRadius: 999,
    overflow: 'hidden',
    paddingHorizontal: 10,
    fontFamily: fonts.ui.extraBold,
    fontSize: 11,
    lineHeight: 17,
    color: colors.pineDeep,
  },
  sections: { flex: 1 },
  pinnedSection: { flex: PINNED_FLEX },
  restSection: { flex: REST_FLEX, overflow: 'hidden' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingBottom: 60 },
  emptyHand: { fontSize: 40, marginBottom: 12 },
  emptyTitle: { fontFamily: fonts.hand.bold, fontSize: 32, color: colors.ink, marginBottom: 6 },
  emptySub: { fontFamily: fonts.ui.regular, fontSize: 15, color: colors.inkSoft, textAlign: 'center' },
  emptyBtn: {
    marginTop: 22,
    backgroundColor: colors.leaf,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
  },
  emptyBtnText: { fontFamily: fonts.ui.bold, fontSize: 16, color: colors.pine },
  composerBtn: {
    position: 'absolute',
    right: 20,
    alignItems: 'center',
    justifyContent: 'center',
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.pine,
    shadowColor: colors.shadow,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  composerPressed: { transform: [{ scale: 0.96 }] },
  decorateFab: {
    position: 'absolute',
    left: 20,
    alignItems: 'center',
    justifyContent: 'center',
    width: 52,
    height: 52,
    borderRadius: 26,
    shadowColor: colors.shadow,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  deleteBtn: {
    position: 'absolute',
    left: 20,
    alignItems: 'center',
    justifyContent: 'center',
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.danger,
    shadowColor: colors.shadow,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  deleteBtnHover: { transform: [{ scale: 1.15 }] },
  missingTitle: { fontFamily: fonts.hand.bold, fontSize: 30, color: colors.ink },
  missingSub: { fontFamily: fonts.ui.regular, fontSize: 14, color: colors.inkSoft, marginTop: 6 },
  missingBtn: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.accent,
  },
  missingBtnText: { fontFamily: fonts.ui.bold, color: colors.background },
  missingBack: { marginTop: 12, paddingVertical: 8 },
  missingBackText: { fontFamily: fonts.ui.semibold, fontSize: 14, color: colors.inkSoft },
  previewOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    zIndex: 8,
  },
  previewBox: { alignItems: 'center' },
  previewDashed: {
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  previewPill: {
    marginTop: 8,
    backgroundColor: colors.brandYellow,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    shadowColor: colors.black,
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  previewPillText: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 13,
    color: colors.ink,
  },
});
