import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  Share,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, boardColors, boardColorNames, doorInk, fonts, offeredBoardColors, onTint } from '../theme';
import { Avatar } from './Avatar';
import { useMyBoards } from '../hooks/useBoards';
import { useBoard } from '../hooks/useBoard';
import { useSession } from '../store/session';
import { useToast } from '../store/toast';
import {
  deleteBoard as apiDeleteBoard,
  friendlyMessage,
  getDoorOptions,
  getInviteLink,
  leaveBoard as apiLeaveBoard,
  renameBoard as apiRenameBoard,
  resetInviteLink,
  setBoardDoor,
  setBoardPlainDoor,
  type DoorOption,
} from '../lib/api';
import { inviteCodeMessage, inviteMessage } from '../lib/inviteLinks';
import { forgetBoard } from '../lib/lastBoard';
import { clearBoardDataCache } from '../lib/boardDataCache';
import { BoardColor } from '../types';

type Props = {
  visible: boolean;
  currentBoardId: string;
  onClose: () => void;
};

/**
 * Fridge switcher bottom sheet (opened from the fridge title chevron): the
 * caller's fridges with member counts, New fridge, Join with an invite, and
 * the current fridge's settings (colour, members, invite, leave/delete).
 */
export function boardAcronym(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

export function BoardSwitcher({ visible, currentBoardId, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const {
    boards,
    reload,
    error: boardsError,
    loading: boardsLoading,
  } = useMyBoards({ enabled: visible });
  const {
    board: loadedBoard,
    members: currentMembers,
    refreshMeta,
  } = useBoard(currentBoardId);
  const me = useSession((s) => s.user);
  const [optimisticColor, setOptimisticColor] = useState<BoardColor | null>(null);
  const [doorOptions, setDoorOptions] = useState<DoorOption[]>([]);
  const [doorLoading, setDoorLoading] = useState(false);
  const [savingDoor, setSavingDoor] = useState(false);
  const [optimisticDoor, setOptimisticDoor] = useState<string | null | undefined>(undefined);
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invite, setInvite] = useState<{ token: string; code: string } | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [resettingInvite, setResettingInvite] = useState(false);

  const listedBoard = boards.find((b) => b.id === currentBoardId);
  const currentBoard = loadedBoard ?? listedBoard ?? null;
  const currentColor = optimisticColor ?? currentBoard?.color ?? null;
  const currentDoor =
    optimisticDoor !== undefined ? optimisticDoor : currentBoard?.doorPack ?? null;

  const myMembership = me ? currentMembers.find((m) => m.userId === me.id) : undefined;
  const isOwner = myMembership?.role === 'owner';
  const memberCount = currentMembers.length || listedBoard?.memberCount || 0;

  useEffect(() => {
    if (!visible) return;
    // The board list is loaded lazily by useMyBoards({ enabled: visible });
    // board meta and owned door finishes refresh when the sheet opens.
    void refreshMeta();
    let alive = true;
    void (async () => {
      setDoorLoading(true);
      try {
        const options = await getDoorOptions(currentBoardId);
        if (alive) setDoorOptions(options);
      } catch {
        // Keep the last list; the Plain option still works.
      } finally {
        if (alive) setDoorLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [visible, refreshMeta, currentBoardId]);

  const closeSheet = () => {
    setRenaming(false);
    setDraftName('');
    setOptimisticColor(null);
    setOptimisticDoor(undefined);
    setInviteOpen(false);
    setInvite(null);
    onClose();
  };

  const goBoard = (id: string) => {
    if (id === currentBoardId) {
      closeSheet();
      return;
    }
    router.replace(`/board/${id}`);
  };

  const pickPlainColor = async (color: BoardColor) => {
    if (
      !currentBoard ||
      !isOwner ||
      savingDoor ||
      (currentDoor === null && currentColor === color)
    ) {
      return;
    }
    // Paint the choice immediately; roll it back if the write fails.
    setOptimisticColor(color);
    setOptimisticDoor(null);
    setSavingDoor(true);
    try {
      await setBoardPlainDoor(currentBoard.id, color);
      useToast.getState().show(`${boardColorNames[color]} door`);
      await refreshMeta();
      setOptimisticDoor(undefined);
      setOptimisticColor(null);
    } catch (e) {
      setOptimisticColor(null);
      setOptimisticDoor(undefined);
      useToast.getState().show(friendlyMessage(e));
    } finally {
      setSavingDoor(false);
    }
  };

  const pickDoor = async (packId: string | null) => {
    if (!currentBoard || !isOwner || savingDoor || currentDoor === packId) return;
    setOptimisticDoor(packId);
    setSavingDoor(true);
    try {
      await setBoardDoor(currentBoard.id, packId);
      useToast.getState().show(packId ? 'Door updated' : 'Plain door restored');
      await refreshMeta();
      setOptimisticDoor(undefined);
    } catch (e) {
      setOptimisticDoor(undefined);
      useToast.getState().show(friendlyMessage(e));
    } finally {
      setSavingDoor(false);
    }
  };

  const startRename = () => {
    if (!currentBoard) return;
    setDraftName(currentBoard.name);
    setRenaming(true);
  };

  const saveName = async () => {
    const next = draftName.trim();
    if (!currentBoard || !isOwner || !next || savingName) return;
    if (next === currentBoard.name) {
      setRenaming(false);
      setDraftName('');
      return;
    }
    setSavingName(true);
    try {
      await apiRenameBoard(currentBoard.id, next, currentColor ?? currentBoard.color);
      setRenaming(false);
      setDraftName('');
      await Promise.all([reload(), refreshMeta()]);
    } catch (e) {
      useToast.getState().show(friendlyMessage(e));
    } finally {
      setSavingName(false);
    }
  };

  const loadInvite = async () => {
    if (!currentBoard || inviteLoading) return;
    setInviteLoading(true);
    try {
      const link = await getInviteLink(currentBoard.id);
      setInvite({ token: link.token, code: link.code });
    } catch (e) {
      useToast.getState().show(friendlyMessage(e));
    } finally {
      setInviteLoading(false);
    }
  };

  const toggleInvite = () => {
    if (inviteOpen) {
      setInviteOpen(false);
      return;
    }
    setInviteOpen(true);
    if (!invite) void loadInvite();
  };

  const shareInviteLink = async () => {
    if (!currentBoard || !invite) return;
    try {
      await Share.share({ message: inviteMessage(currentBoard.name, invite.token) });
    } catch (e) {
      useToast.getState().show(friendlyMessage(e));
    }
  };

  const shareInviteCode = async () => {
    if (!currentBoard || !invite) return;
    try {
      await Share.share({ message: inviteCodeMessage(currentBoard.name, invite.code) });
    } catch (e) {
      useToast.getState().show(friendlyMessage(e));
    }
  };

  const confirmResetInvite = () => {
    Alert.alert('Reset the invite link?', 'The current link and code stop working immediately.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: async () => {
          setResettingInvite(true);
          try {
            await resetInviteLink(currentBoardId);
            setInvite(null);
            await loadInvite();
          } catch (e) {
            useToast.getState().show(friendlyMessage(e));
          } finally {
            setResettingInvite(false);
          }
        },
      },
    ]);
  };

  const leaveCurrent = async () => {
    if (!currentBoard) return;
    const boardId = currentBoard.id;
    await apiLeaveBoard(boardId);
    await clearBoardDataCache(useSession.getState().user?.id ?? null, boardId);
    await forgetBoard();
    closeSheet();
    await reload();
    router.replace('/');
  };

  const confirmLeave = () => {
    const name = currentBoard?.name ?? 'this fridge';
    Alert.alert(`Leave “${name}”?`, 'You can rejoin with an invite link.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: () => {
          leaveCurrent().catch((e) => useToast.getState().show(friendlyMessage(e)));
        },
      },
    ]);
  };

  const confirmDelete = () => {
    if (!currentBoard) return;
    const name = currentBoard.name;
    Alert.alert(`Delete “${name}”?`, 'The fridge and all its posts will be removed for everyone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete fridge',
        style: 'destructive',
        onPress: async () => {
          try {
            const boardId = currentBoard.id;
            await apiDeleteBoard(boardId);
            await clearBoardDataCache(useSession.getState().user?.id ?? null, boardId);
            await forgetBoard();
            closeSheet();
            await reload();
            router.replace('/');
          } catch (e) {
            useToast.getState().show(friendlyMessage(e));
          }
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={closeSheet}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable
          style={styles.scrim}
          onPress={closeSheet}
          accessibilityRole="button"
          accessibilityLabel="Close fridge menu"
        />
        <View
          style={[
            styles.sheet,
            { maxHeight: Math.max(280, windowHeight - insets.top - 16) },
          ]}
          accessibilityViewIsModal
        >
          <Pressable
            onPress={closeSheet}
            hitSlop={7}
            accessibilityRole="button"
            accessibilityLabel="Close fridge menu"
            style={styles.closeBtn}
          >
            <MaterialCommunityIcons name="close" size={18} color={colors.inkSoft} />
          </Pressable>
          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={[
              styles.sheetBody,
              { paddingBottom: insets.bottom + 24 },
            ]}
            showsVerticalScrollIndicator={false}
            bounces={false}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.label}>Your fridges</Text>
            <View style={styles.group}>
              {boards.length > 0 ? (
                <ScrollView
                  style={styles.fridgeList}
                  contentContainerStyle={styles.fridgeListContent}
                  nestedScrollEnabled
                  bounces={false}
                  showsVerticalScrollIndicator
                >
                  {boards.map((b, i) => {
                    const isCurrent = b.id === currentBoardId;
                    const count = isCurrent
                      ? currentMembers.length || b.memberCount
                      : b.memberCount;
                    const chipColor = isCurrent ? (optimisticColor ?? b.color) : b.color;
                    return (
                      <Pressable
                        key={b.id}
                        style={[styles.row, i === boards.length - 1 && styles.rowLast]}
                        onPress={() => goBoard(b.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${b.name}`}
                      >
                        <View style={[styles.chip, { backgroundColor: boardColors[chipColor] }]}>
                          <Text style={[styles.chipText, { color: doorInk(chipColor) }]}>
                            {boardAcronym(b.name)}
                          </Text>
                        </View>
                        <View style={styles.rowText}>
                          <Text style={styles.name} numberOfLines={1}>
                            {b.name}
                          </Text>
                          {count != null ? (
                            <Text style={styles.sub}>
                              {count} {count === 1 ? 'person' : 'people'}
                            </Text>
                          ) : null}
                        </View>
                        {b.id === currentBoardId ? (
                          <MaterialCommunityIcons
                            name="check"
                            size={24}
                            color={colors.accent}
                          />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}
              {boards.length === 0 ? (
                <View style={styles.emptyRow}>
                  {boardsLoading ? (
                    <ActivityIndicator size="small" color={colors.inkSoft} />
                  ) : null}
                  <Text style={styles.emptyText}>
                    {boardsLoading ? 'Loading fridges…' : 'No fridges yet'}
                  </Text>
                </View>
              ) : null}
            </View>

            {boardsError ? (
              <View style={styles.errorRow}>
                <Text style={styles.errorText} numberOfLines={2}>
                  {boardsError}
                </Text>
                <Pressable
                  onPress={() => void reload()}
                  disabled={boardsLoading}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading fridges"
                >
                  {boardsLoading ? (
                    <ActivityIndicator size="small" color={colors.accent} />
                  ) : (
                    <Text style={styles.errorRetry}>Retry</Text>
                  )}
                </Pressable>
              </View>
            ) : null}

            <View style={styles.group}>
              <Pressable
                style={styles.row}
                onPress={() => {
                  closeSheet();
                  router.push('/create');
                }}
                accessibilityRole="button"
                accessibilityLabel="New fridge"
              >
                <MaterialCommunityIcons name="plus" size={22} color={colors.ink} />
                <Text style={styles.actionLabel}>New fridge</Text>
              </Pressable>
              <Pressable
                style={[styles.row, styles.rowLast]}
                onPress={() => {
                  closeSheet();
                  router.push('/join');
                }}
                accessibilityRole="button"
                accessibilityLabel="Join with an invite"
              >
                <MaterialCommunityIcons name="link-variant" size={22} color={colors.ink} />
                <Text style={styles.actionLabel}>Join with an invite</Text>
              </Pressable>
            </View>

            <View style={styles.sectionHead}>
              <Text style={styles.label}>Current fridge</Text>
              {currentBoard ? (
                <View style={styles.currentMeta}>
                  <Text style={styles.currentName} numberOfLines={1}>
                    {currentBoard.name}
                  </Text>
                  <View style={[styles.rolePill, !isOwner && styles.rolePillMember]}>
                    <Text style={[styles.rolePillText, !isOwner && styles.rolePillTextMember]}>
                      {isOwner ? 'Owner' : 'Member'}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>
            <View style={styles.group}>
              {isOwner ? (
                <>
                  {renaming ? (
                    <View style={styles.nameEditor}>
                      <TextInput
                        style={styles.nameInput}
                        value={draftName}
                        onChangeText={setDraftName}
                        placeholder="Fridge name"
                        placeholderTextColor={colors.inkFaint}
                        maxLength={60}
                        autoFocus
                        returnKeyType="done"
                        onSubmitEditing={() => void saveName()}
                      />
                      <View style={styles.nameActions}>
                        <Pressable
                          onPress={() => {
                            setRenaming(false);
                            setDraftName('');
                          }}
                          disabled={savingName}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel="Cancel renaming"
                        >
                          <Text style={styles.nameCancel}>Cancel</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => void saveName()}
                          disabled={!draftName.trim() || savingName}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel="Save fridge name"
                        >
                          <Text
                            style={[
                              styles.nameSave,
                              (!draftName.trim() || savingName) && styles.nameSaveDisabled,
                            ]}
                          >
                            {savingName ? 'Saving…' : 'Save'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <Pressable
                      style={styles.settingRow}
                      onPress={startRename}
                      accessibilityRole="button"
                      accessibilityLabel="Rename fridge"
                    >
                      <Text style={styles.settingLabel}>Name</Text>
                      <Text style={styles.rowValue} numberOfLines={1}>
                        {currentBoard?.name ?? ''}
                      </Text>
                      <MaterialCommunityIcons
                        name="pencil-outline"
                        size={18}
                        color={colors.inkSoft}
                      />
                    </Pressable>
                  )}
                  <View style={styles.divider} />
                  <View style={styles.doorBlock}>
                    <View style={styles.colorHead}>
                      <Text style={styles.settingLabel}>Door</Text>
                      {savingDoor || doorLoading ? (
                        <ActivityIndicator size="small" color={colors.inkSoft} />
                      ) : null}
                    </View>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.doorRow}
                    >
                      {offeredBoardColors.map((color) => {
                        const active = currentDoor === null && currentColor === color;
                        return (
                          <Pressable
                            key={color}
                            onPress={() => void pickPlainColor(color)}
                            disabled={savingDoor}
                            style={styles.doorOption}
                            accessibilityRole="button"
                            accessibilityLabel={`${boardColorNames[color]} plain door`}
                            accessibilityState={{ selected: active }}
                          >
                            <View
                              style={[
                                styles.doorSwatch,
                                { backgroundColor: boardColors[color] },
                                active && styles.doorSwatchActive,
                              ]}
                            >
                              {active ? (
                                <MaterialCommunityIcons
                                  name="check"
                                  size={16}
                                  color={onTint(boardColors[color])}
                                />
                              ) : null}
                            </View>
                            <Text
                              style={[
                                styles.doorLabel,
                                active && styles.doorLabelActive,
                              ]}
                              numberOfLines={2}
                            >
                              {boardColorNames[color]}
                            </Text>
                          </Pressable>
                        );
                      })}
                      {doorOptions.map((option) => {
                        const active = currentDoor === option.id;
                        const premium = !option.owned;
                        const base =
                          option.door.base ?? boardColors[currentColor ?? 'sage'];
                        return (
                          <Pressable
                            key={option.id}
                            onPress={() => {
                              if (premium) {
                                closeSheet();
                                router.push(
                                  `/shop/${option.id}?boardId=${currentBoardId}`,
                                );
                                return;
                              }
                              void pickDoor(option.id);
                            }}
                            disabled={savingDoor}
                            style={styles.doorOption}
                            accessibilityRole="button"
                            accessibilityLabel={`Door finish ${option.door.name ?? option.name}${
                              premium ? ', premium, opens pack details' : ''
                            }`}
                            accessibilityState={{ selected: active }}
                          >
                            <View
                              style={[
                                styles.doorSwatch,
                                { backgroundColor: base },
                                active && styles.doorSwatchActive,
                              ]}
                            >
                              {active ? (
                                <MaterialCommunityIcons
                                  name="check"
                                  size={16}
                                  color={onTint(base)}
                                />
                              ) : null}
                              {premium ? (
                                <View style={styles.doorStar}>
                                  <MaterialCommunityIcons
                                    name="star"
                                    size={9}
                                    color={colors.ink}
                                  />
                                </View>
                              ) : null}
                            </View>
                            <Text
                              style={[
                                styles.doorLabel,
                                active && styles.doorLabelActive,
                              ]}
                              numberOfLines={2}
                            >
                              {option.door.name ?? option.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                    {!doorLoading && doorOptions.length === 0 ? (
                      <Text style={styles.doorHint}>
                        Buy a pack with a door finish to unlock more.
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.divider} />
                </>
              ) : null}

              <Pressable
                style={styles.settingRow}
                onPress={() => {
                  closeSheet();
                  router.push(`/board/${currentBoardId}/people`);
                }}
                accessibilityRole="button"
                accessibilityLabel="Members"
              >
                <Text style={styles.settingLabel}>Members</Text>
                <View style={styles.rowEnd}>
                  {currentMembers.length > 0 ? (
                    <View style={styles.stack}>
                      {currentMembers.slice(0, 3).map((m, i) => (
                        <View
                          key={m.userId}
                          style={[styles.stackAvatar, i > 0 && styles.stackOverlap]}
                        >
                          <Avatar name={m.user.displayName} size={24} />
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {memberCount > 0 ? (
                    <Text style={styles.rowValue}>
                      {memberCount} {memberCount === 1 ? 'person' : 'people'}
                    </Text>
                  ) : null}
                  <MaterialCommunityIcons name="chevron-right" size={20} color={colors.inkFaint} />
                </View>
              </Pressable>

              <View style={styles.divider} />
              <Pressable
                style={styles.settingRow}
                onPress={toggleInvite}
                accessibilityRole="button"
                accessibilityLabel="Invite someone"
                accessibilityState={{ expanded: inviteOpen }}
              >
                <Text style={styles.settingLabel}>Invite someone</Text>
                <MaterialCommunityIcons
                  name={inviteOpen ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={colors.inkSoft}
                />
              </Pressable>
              {inviteOpen ? (
                <View style={styles.invitePanel}>
                  {inviteLoading && !invite ? (
                    <ActivityIndicator color={colors.pine} style={styles.inviteSpinner} />
                  ) : invite ? (
                    <>
                      <View style={styles.inviteCodeCard}>
                        <Text style={styles.inviteCode} selectable testID="invite-code">
                          {invite.code}
                        </Text>
                      </View>
                      <View style={styles.inviteActions}>
                        <Pressable
                          onPress={() => void shareInviteLink()}
                          accessibilityRole="button"
                          accessibilityLabel="Share invite link"
                          style={styles.invitePrimary}
                        >
                          <Text style={styles.invitePrimaryText}>Share link</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => void shareInviteCode()}
                          accessibilityRole="button"
                          accessibilityLabel="Share invite code"
                          style={styles.inviteGhost}
                        >
                          <Text style={styles.inviteGhostText}>Share code</Text>
                        </Pressable>
                      </View>
                      {isOwner ? (
                        <Pressable
                          onPress={confirmResetInvite}
                          disabled={resettingInvite}
                          accessibilityRole="button"
                          accessibilityLabel="Reset invite link"
                          style={styles.inviteReset}
                        >
                          <Text style={styles.inviteResetText}>
                            {resettingInvite ? 'Resetting…' : 'Reset link'}
                          </Text>
                        </Pressable>
                      ) : null}
                    </>
                  ) : (
                    <Pressable
                      onPress={() => void loadInvite()}
                      accessibilityRole="button"
                      accessibilityLabel="Get invite link"
                      style={styles.invitePrimary}
                    >
                      <Text style={styles.invitePrimaryText}>Get invite link</Text>
                    </Pressable>
                  )}
                </View>
              ) : null}

              {memberCount > 1 ? (
                <>
                  <View style={styles.divider} />
                  <Pressable
                    style={styles.settingRow}
                    onPress={confirmLeave}
                    accessibilityRole="button"
                    accessibilityLabel="Leave fridge"
                  >
                    <Text style={[styles.settingLabel, styles.dangerText]}>Leave fridge</Text>
                    <MaterialCommunityIcons name="exit-to-app" size={20} color={colors.danger} />
                  </Pressable>
                </>
              ) : null}

              {isOwner ? (
                <>
                  <View style={styles.divider} />
                  <Pressable
                    style={styles.settingRow}
                    onPress={confirmDelete}
                    accessibilityRole="button"
                    accessibilityLabel="Delete fridge"
                  >
                    <Text style={[styles.settingLabel, styles.dangerText]}>Delete fridge</Text>
                    <MaterialCommunityIcons
                      name="trash-can-outline"
                      size={20}
                      color={colors.danger}
                    />
                  </Pressable>
                </>
              ) : null}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.scrim,
  },
  sheet: {
    flexShrink: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  sheetScroll: { flexShrink: 1 },
  closeBtn: {
    position: 'absolute',
    top: 10,
    right: 14,
    zIndex: 2,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  sheetBody: {
    paddingHorizontal: 20,
    paddingTop: 18,
    gap: 10,
  },
  emptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 16,
  },
  emptyText: { fontFamily: fonts.ui.regular, fontSize: 14, color: colors.inkSoft },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorText: {
    flex: 1,
    fontFamily: fonts.ui.regular,
    fontSize: 13,
    color: colors.danger,
  },
  errorRetry: { fontFamily: fonts.ui.bold, fontSize: 13, color: colors.accentDeep },
  label: {
    fontFamily: fonts.ui.semibold,
    fontSize: 14,
    color: colors.inkSoft,
    paddingLeft: 4,
  },
  group: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  fridgeList: { maxHeight: 280 },
  fridgeListContent: { paddingBottom: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  // No trailing divider under a group's last item.
  rowLast: { borderBottomWidth: 0 },
  chip: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontFamily: fonts.ui.bold, fontSize: 16, color: colors.ink },
  rowText: { flex: 1 },
  name: { fontFamily: fonts.ui.semibold, fontSize: 17, color: colors.ink },
  sub: { fontFamily: fonts.ui.regular, fontSize: 14, color: colors.inkSoft, marginTop: 2 },
  actionLabel: { fontFamily: fonts.ui.semibold, fontSize: 17, color: colors.ink },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
  },
  settingLabel: { flex: 1, fontFamily: fonts.ui.semibold, fontSize: 16, color: colors.ink },
  rowEnd: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowValue: { flexShrink: 1, fontFamily: fonts.ui.regular, fontSize: 15, color: colors.inkSoft },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  currentMeta: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  currentName: { flex: 1, fontFamily: fonts.ui.bold, fontSize: 14, color: colors.ink },
  rolePill: {
    backgroundColor: colors.leaf,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  rolePillMember: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rolePillText: { fontFamily: fonts.ui.bold, fontSize: 11, color: colors.pine },
  rolePillTextMember: { color: colors.inkSoft },
  colorHead: { flexDirection: 'row', alignItems: 'center' },
  doorBlock: { paddingVertical: 13, gap: 10 },
  doorRow: { flexDirection: 'row', gap: 6, paddingRight: 8 },
  doorOption: { width: 64, alignItems: 'center', gap: 4 },
  doorSwatch: {
    width: 44,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doorSwatchActive: { borderWidth: 2, borderColor: colors.accent },
  doorStar: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.brandYellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doorLabel: {
    fontFamily: fonts.ui.semibold,
    fontSize: 11,
    lineHeight: 13,
    minHeight: 26,
    color: colors.inkSoft,
    textAlign: 'center',
  },
  doorLabelActive: { color: colors.ink },
  doorHint: { fontFamily: fonts.ui.regular, fontSize: 12, color: colors.inkFaint },
  nameEditor: { paddingVertical: 13, gap: 10 },
  nameInput: {
    height: 44,
    backgroundColor: colors.background,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontFamily: fonts.ui.semibold,
    fontSize: 16,
    color: colors.ink,
  },
  nameActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 20,
  },
  nameCancel: { fontFamily: fonts.ui.semibold, fontSize: 14, color: colors.inkSoft },
  nameSave: { fontFamily: fonts.ui.bold, fontSize: 14, color: colors.accentDeep },
  nameSaveDisabled: { color: colors.inkFaint },
  stack: { flexDirection: 'row', alignItems: 'center' },
  stackAvatar: { borderRadius: 14, borderWidth: 2, borderColor: colors.avatarRing },
  stackOverlap: { marginLeft: -8 },
  invitePanel: { paddingBottom: 14, gap: 10 },
  inviteSpinner: { paddingVertical: 16 },
  inviteCodeCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  inviteCode: {
    fontFamily: fonts.ui.extraBold,
    fontSize: 24,
    letterSpacing: 3,
    color: colors.ink,
  },
  inviteActions: { flexDirection: 'row', gap: 10 },
  invitePrimary: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.pine,
  },
  invitePrimaryText: { fontFamily: fonts.ui.bold, fontSize: 15, color: colors.onPine },
  inviteGhost: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inviteGhostText: { fontFamily: fonts.ui.bold, fontSize: 15, color: colors.pine },
  inviteReset: { alignItems: 'center', paddingVertical: 6 },
  inviteResetText: { fontFamily: fonts.ui.semibold, fontSize: 13, color: colors.danger },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  dangerText: { color: colors.danger },
});
