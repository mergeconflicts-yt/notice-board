import { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, fonts } from '../../../../theme';
import { NotePaper } from '../../../../components/NotePaper';
import { AddNoteSheet, NoteDraft } from '../../../../components/AddNoteSheet';
import { useBoard } from '../../../../hooks/useBoard';
import { useSession } from '../../../../store/session';
import { useToast } from '../../../../store/toast';
import { paperStyleFrom, usePaperOption, usePapers } from '../../../../store/papers';
import { cachedPhotoUri } from '../../../../lib/photoCache';
import { friendlyMessage, reportPost } from '../../../../lib/api';
import { keepUntilLabel } from '../../../../utils/note';
import { requestPinReveal } from '../../../../lib/pinReveal';

const CLOSE_SIZE = 40;
const noop = () => {};

export default function ItemDetailScreen() {
  const { id, noteId } = useLocalSearchParams<{ id: string; noteId: string }>();
  const boardId = id as string;
  const { items, entries, members, loading, toggleEntry, setDone, setPinned, keepLonger, removeItem, restoreItem, editItem, editList } =
    useBoard(boardId);
  const me = useSession((s) => s.user);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  // Entries as they were when the editor opened — reconciled against these,
  // not the live list (other members may have added rows since). Updated as a
  // save progresses so a retry after a partial failure resumes rather than
  // repeating work.
  const [editSnapshot, setEditSnapshot] = useState<{ id: string; text: string }[] | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [keeping, setKeeping] = useState(false);
  const [expiryFlash, setExpiryFlash] = useState(false);
  const [expiryPulse] = useState(() => new Animated.Value(0));
  const prevExpiryRef = useRef<string | null>(null);
  const { width: screenW, height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const item = items.find((i) => i.id === noteId) ?? null;
  const itemEntries = entries.filter((e) => e.itemId === noteId);
  const paperOption = usePaperOption(item?.paperStyle ?? null);

  useEffect(() => {
    void usePapers.getState().load(boardId);
  }, [boardId]);

  const isCreator = !!me && me.id === item?.createdBy;
  const isOwner = me ? members.find((m) => m.userId === me.id)?.role === 'owner' : false;
  // Remove is author-or-owner only (the server enforces the same rule).
  const canRemove = isCreator || isOwner;
  const done = Boolean(item?.doneAt);
  const completedBy = item?.doneBy
    ? (members.find((m) => m.userId === item?.doneBy)?.user.displayName ?? null)
    : null;
  const expiry = keepUntilLabel(item?.keepUntil ?? null);
  // What happens to this post next: a date, a forever pin, or a list that
  // leaves once everything is checked.
  const lifetime =
    expiry ??
    (item?.pinned
      ? 'Stays on the board'
      : item?.type === 'list'
        ? 'Leaves when it’s all done'
        : null);

  // Pop the Leaves chip whenever the date actually moves (e.g. after Keep),
  // so the subtle text change is impossible to miss.
  useEffect(() => {
    const prev = prevExpiryRef.current;
    prevExpiryRef.current = expiry;
    if (prev !== null && expiry !== null && prev !== expiry) {
      setExpiryFlash(true);
      expiryPulse.setValue(0);
      Animated.sequence([
        Animated.spring(expiryPulse, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }),
        Animated.timing(expiryPulse, { toValue: 0, duration: 350, useNativeDriver: true }),
      ]).start();
      const t = setTimeout(() => setExpiryFlash(false), 1800);
      return () => clearTimeout(t);
    }
  }, [expiry, expiryPulse]);

  useEffect(() => {
    if (item?.photoPath) void cachedPhotoUri(item.photoPath).then(setPhotoUrl).catch(noop);
  }, [item?.photoPath]);

  if (!item) {
    if (loading) {
      return (
        <View style={styles.container}>
          <ActivityIndicator color={colors.accent} />
        </View>
      );
    }
    // Loaded but absent: expired, removed, or the link is stale.
    return (
      <Pressable style={styles.container} onPress={() => router.back()}>
        <Text style={styles.goneTitle}>This post is gone</Text>
        <Text style={styles.goneSub}>It may have expired or been removed.</Text>
        <View style={styles.goneBtn}>
          <Text style={styles.goneBtnText}>Back to fridge</Text>
        </View>
      </Pressable>
    );
  }

  const canMarkDone = item.type === 'note' || item.type === 'date';
  const canKeepLonger = !item.pinned && item.type !== 'list';

  // Notes open at the board's exact column width so they match the fridge.
  // A photo note is the exception: give the picture the room to be enlarged,
  // preserving its own aspect ratio.
  const boardNoteW = Math.round(0.45 * Math.max(0, screenW - 28));
  const noteW =
    item.type === 'photo' ? Math.round(Math.min(screenW - 48, 560)) : boardNoteW;
  const maxH = screenH - insets.top - insets.bottom - 180;
  const belowTop = 12;

  const handleEdit = async (draft: NoteDraft) => {
    if (!isCreator) return;
    setSaving(true);
    try {
      if (item.type === 'list') {
        // One atomic RPC: diff the draft against the snapshot and send only
        // the adds/edits/removes, so a failure never leaves a half-applied list.
        const base = editSnapshot ?? itemEntries;
        const baseText = new Map(base.map((e) => [e.id, e.text]));
        const draftIds = new Set(draft.entries.map((r) => r.id));
        const adds: { id: string; text: string }[] = [];
        const edits: { id: string; text: string }[] = [];
        for (const row of draft.entries) {
          const previous = baseText.get(row.id);
          if (previous === undefined) adds.push({ id: row.id, text: row.text });
          else if (previous !== row.text) edits.push({ id: row.id, text: row.text });
        }
        const removes = base.filter((e) => !draftIds.has(e.id)).map((e) => e.id);
        // The composer has no notes field: leave any existing body untouched.
        await editList(item, { title: draft.title, color: draft.color, adds, edits, removes });
      } else {
        await editItem(item, {
          body: item.type === 'note' || item.type === 'photo' ? draft.body : undefined,
          title: item.type === 'date' ? draft.title : undefined,
          eventAt: item.type === 'date' ? draft.eventAt : undefined,
          // The composer has no place field: leave any existing place untouched.
          place: undefined,
          color: draft.color,
        });
      }
      setEditSnapshot(null);
      setEditing(false);
    } catch {
      // useBoard already showed the error; keep the sheet open to retry.
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!canRemove) return;
    const snapshot = item;
    try {
      await removeItem(item);
    } catch {
      // Stay on the screen; useBoard already reported the failure.
      return;
    }
    router.back();
    useToast.getState().show('Removed', {
      label: 'Undo',
      onPress: () => restoreItem(snapshot).catch(noop),
    });
  };

  // Quiet report: the post stays up, the board owner sees it in Fridge
  // settings, and the reporter only gets a thank-you (no details leak).
  const handleReport = () => {
    if (!item) return;
    Alert.alert('Report this post?', 'The fridge owner will take a look. The person who posted it won’t be told.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Report',
        onPress: () => {
          void reportPost(item.id)
            .then(() => useToast.getState().show('Thanks — the fridge owner will take a look.'))
            .catch((e) => useToast.getState().show(friendlyMessage(e)));
        },
      },
    ]);
  };

  return (
    <Pressable style={styles.container} onPress={() => router.back()}>
      <BlurView intensity={20} tint="default" pointerEvents="none" style={StyleSheet.absoluteFill} />
      <View style={styles.center}>
        <Pressable onPress={noop} style={{ width: noteW }}>
          <ScrollView
            style={{ maxHeight: maxH }}
            contentContainerStyle={styles.noteScrollContent}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            <View style={{ width: noteW }}>
              <NotePaper
                item={item}
                showAllEntries
                entries={itemEntries}
                photoUrl={photoUrl}
                photoFullSize={item.type === 'photo'}
                paperStyle={paperStyleFrom(paperOption)}
                onToggleEntry={item.type === 'list' ? toggleEntry : undefined}
              />
            </View>
          </ScrollView>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            style={[
              styles.closeBtn,
              { left: noteW - CLOSE_SIZE / 2, top: -CLOSE_SIZE / 2 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Close"
            testID="close-viewer"
          >
            <MaterialCommunityIcons name="close" size={22} color={colors.ink} />
          </Pressable>
        </Pressable>

        {done || lifetime ? (
          <View style={[styles.metaRow, { marginTop: belowTop }]}>
            {done ? (
              <View style={[styles.chip, styles.doneChip]}>
                <MaterialCommunityIcons name="check-circle" size={14} color={colors.accentDeep} />
                <Text style={styles.doneChipText}>
                  {completedBy ? `Done · ${completedBy}` : 'Done'}
                </Text>
              </View>
            ) : null}
            {lifetime ? (
              <Animated.View
                style={[
                  styles.chip,
                  expiryFlash && styles.chipFlash,
                  {
                    transform: [
                      {
                        scale: expiryPulse.interpolate({
                          inputRange: [0, 1],
                          outputRange: [1, 1.12],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={item.pinned ? 'pin-outline' : 'clock-outline'}
                  size={14}
                  color={expiryFlash ? colors.accentDeep : colors.inkSoft}
                />
                <Text style={[styles.chipText, expiryFlash && styles.chipTextFlash]}>
                  {lifetime}
                </Text>
              </Animated.View>
            ) : null}
          </View>
        ) : (
          <View style={{ height: belowTop }} />
        )}

        <View style={[styles.actionBar, { maxWidth: screenW - 48 }]}>
          {canMarkDone ? (
            <ActionButton
              icon={done ? 'undo' : 'check-circle-outline'}
              label={done ? 'Reopen' : 'Done'}
              active={done}
              onPress={() => setDone(item, !done).catch(noop)}
            />
          ) : null}
          <ActionButton
            icon={item.pinned ? 'pin-off-outline' : 'pin-outline'}
            label={item.pinned ? 'Unpin' : 'Pin'}
            active={item.pinned}
            onPress={() => {
              const pinning = !item.pinned;
              setPinned(item, pinning)
                .then(() => {
                  // The board reveals fresh pins on return; unpins need none.
                  if (pinning) requestPinReveal(item.id);
                })
                .catch(noop);
            }}
          />
          {canKeepLonger ? (
            <ActionButton
              icon="clock-plus-outline"
              label={keeping ? 'Keeping…' : 'Keep'}
              busy={keeping}
              testID="action-keep"
              onPress={() => {
                if (keeping) return;
                setKeeping(true);
                keepLonger(item)
                  .catch(noop)
                  .finally(() => setKeeping(false));
              }}
            />
          ) : null}
          {isCreator ? (
            <ActionButton
              icon="pencil-outline"
              label="Edit"
              testID="action-edit"
              onPress={() => {
                setEditSnapshot(itemEntries);
                setEditing(true);
              }}
            />
          ) : (
            <ActionButton icon="flag-outline" label="Report" testID="action-report" onPress={handleReport} />
          )}
          {canRemove ? (
            <ActionButton
              icon="trash-can-outline"
              label="Remove"
              destructive
              onPress={handleRemove}
              testID="action-remove"
            />
          ) : null}
        </View>
      </View>

      <AddNoteSheet
        visible={editing && isCreator}
        boardId={boardId}
        submitting={saving}
        submitLabel="Save"
        initial={item}
        photoUrl={photoUrl}
        entries={(editSnapshot ?? itemEntries).map((e) => ({ id: e.id, text: e.text }))}
        onClose={() => {
          setEditing(false);
          setEditSnapshot(null);
        }}
        onSubmit={handleEdit}
      />
    </Pressable>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
  destructive = false,
  active = false,
  busy = false,
  testID,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  onPress: () => void;
  destructive?: boolean;
  active?: boolean;
  busy?: boolean;
  testID?: string;
}) {
  const tint = destructive ? colors.danger : active ? colors.accentDeep : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      disabled={busy}
      style={[styles.actionBtn, busy && styles.actionBtnBusy]}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
    >
      <View style={[styles.actionIconWrap, active && styles.actionIconActive]}>
        <MaterialCommunityIcons name={icon} size={20} color={tint} />
      </View>
      <Text style={[styles.actionLabel, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.backdrop,
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  noteScrollContent: { alignItems: 'center' },
  closeBtn: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    width: CLOSE_SIZE,
    height: CLOSE_SIZE,
    borderRadius: CLOSE_SIZE / 2,
    backgroundColor: colors.overlay,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, flexWrap: 'wrap', paddingHorizontal: 24 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.overlay,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { fontFamily: fonts.ui.semibold, fontSize: 12, color: colors.inkSoft },
  chipFlash: { backgroundColor: colors.highlight, borderColor: colors.accentDeep, borderWidth: 1.5 },
  chipTextFlash: { color: colors.accentDeep, fontFamily: fonts.ui.bold },
  doneChip: { backgroundColor: colors.highlight, borderColor: colors.border },
  doneChipText: { fontFamily: fonts.ui.bold, fontSize: 12, color: colors.accentDeep },
  actionBar: {
    flexDirection: 'row',
    // Wrap to a second centered row rather than clipping when five buttons
    // don't fit a 360/375dp screen.
    flexWrap: 'wrap',
    alignItems: 'stretch',
    justifyContent: 'center',
    gap: 2,
    marginTop: 12,
    marginHorizontal: 24,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: colors.overlay,
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: '0 8px 20px -8px rgba(20,30,25,0.35)',
  },
  actionBtn: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 54,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 14,
  },
  actionIconWrap: { alignItems: 'center', justifyContent: 'center', width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accentWash },
  actionIconActive: { backgroundColor: colors.selected },
  actionLabel: { fontFamily: fonts.ui.bold, fontSize: 10 },
  actionBtnBusy: { opacity: 0.6 },
  goneTitle: { fontFamily: fonts.hand.bold, fontSize: 30, color: colors.ink },
  goneSub: { fontFamily: fonts.ui.regular, fontSize: 14, color: colors.inkSoft, marginTop: 6 },
  goneBtn: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.ink,
  },
  goneBtnText: { fontFamily: fonts.ui.bold, color: colors.background },
});
