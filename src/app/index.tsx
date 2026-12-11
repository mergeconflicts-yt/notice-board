import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect, usePathname } from 'expo-router';
import { boardColors, colors, doorInk, doorSoft, fonts } from '../theme';
import { Button } from '../components/Button';
import { IdentitySheet } from '../components/IdentitySheet';
import { useSession } from '../store/session';
import { useMyBoards } from '../hooks/useBoards';
import { useWidgetSync } from '../hooks/useWidgetSync';
import { forgetBoard, recallBoard } from '../lib/lastBoard';
import { clearBoardDataCache } from '../lib/boardDataCache';
import { claimLaunchAutoOpen, consumeLaunchAutoOpen } from '../lib/launchAutoOpen';

export default function StartScreen() {
  const user = useSession((s) => s.user);
  const status = useSession((s) => s.status);
  const pathname = usePathname();
  const setDisplayName = useSession((s) => s.setDisplayName);
  const {
    boards,
    loading: boardsLoading,
    error: boardsError,
    refreshed: boardsRefreshed,
  } = useMyBoards();
  // Keep the home-screen widget in step with the fridge list (and with notes
  // added on other devices) whenever the hub is visible.
  useWidgetSync(boards);
  const [identityFor, setIdentityFor] = useState<'join' | null>(null);
  const [identitySaving, setIdentitySaving] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [showSavePrompt, setShowSavePrompt] = useState(false);
  const [lastBoardId, setLastBoardId] = useState<string | null>(null);
  const [lastBoardLoaded, setLastBoardLoaded] = useState(false);

  // Dismissible "save your account" nudge: 2+ boards, or 7 days after first
  // launch (docs/plan.md §8 step 4). Guests only — signed-up users are safe.
  // Never blocking.
  useEffect(() => {
    if (status !== 'ready' || !user || !user.isAnonymous) return;
    let alive = true;
    void (async () => {
      const dismissed = await AsyncStorage.getItem('notice.savePromptDismissed');
      if (!alive || dismissed) return;
      const first = await AsyncStorage.getItem('notice.firstLaunchAt');
      if (!first) {
        await AsyncStorage.setItem('notice.firstLaunchAt', new Date().toISOString());
        return;
      }
      const old = Date.now() - new Date(first).getTime() > 7 * 24 * 3600 * 1000;
      if (boards.length >= 2 || old) setShowSavePrompt(true);
    })();
    return () => {
      alive = false;
    };
  }, [status, boards.length, user]);

  // Returning users land on the hub instead of being dropped straight into a
  // fridge: the last board is surfaced as "Jump back in" at the top of the
  // list, so resuming is still one tap. Re-read on focus, since switching
  // fridges in the sheet changes which board is "last".
  useFocusEffect(
    useCallback(() => {
      if (status !== 'ready') return;
      let alive = true;
      void recallBoard().then((id) => {
        if (!alive) return;
        setLastBoardId(id);
        setLastBoardLoaded(true);
      });
      return () => {
        alive = false;
      };
    }, [status]),
  );

  // Reopen the last fridge once per launch, the way a returning user expects.
  // Wait for the remembered id and either a cached entry or a settled list so
  // an offline launch still works from the snapshot.
  useEffect(() => {
    if (pathname !== '/' || !lastBoardLoaded) return;
    const last = lastBoardId ? boards.find((b) => b.id === lastBoardId) : undefined;
    if (last) {
      // A board mount may have consumed the claim first (deep link / quick
      // tap); then the hub stays put.
      if (claimLaunchAutoOpen()) router.replace(`/board/${last.id}`);
      return;
    }
    // Nothing remembered, or the list has settled and no longer has it.
    if (!lastBoardId || boardsRefreshed) consumeLaunchAutoOpen();
  }, [pathname, lastBoardLoaded, lastBoardId, boards, boardsRefreshed]);

  // A board deleted or left elsewhere must stop being offered as the
  // shortcut. Only forget it after a completed successful list omits it, so
  // a server outage doesn't erase the resume target.
  useEffect(() => {
    if (!lastBoardId || boardsLoading || !boardsRefreshed || boardsError) return;
    if (boards.some((b) => b.id === lastBoardId)) return;
    let alive = true;
    void (async () => {
      await clearBoardDataCache(user?.id ?? null, lastBoardId);
      await forgetBoard();
      if (alive) setLastBoardId(null);
    })();
    return () => {
      alive = false;
    };
  }, [lastBoardId, boards, boardsLoading, boardsRefreshed, boardsError, user?.id]);

  const dismissSavePrompt = () => {
    setShowSavePrompt(false);
    void AsyncStorage.setItem('notice.savePromptDismissed', '1');
  };

  const needsName = !user || user.displayName === 'Someone';

  // Resume target first, everything else in its usual order.
  const orderedBoards = lastBoardId
    ? [...boards].sort((a, b) =>
        a.id === lastBoardId ? -1 : b.id === lastBoardId ? 1 : 0,
      )
    : boards;
  const hasBoards = orderedBoards.length > 0;

  const startCreate = () => {
    // The create screen collects a missing display name inline, so no
    // "Who are you?" stop is needed first.
    router.push('/create');
  };
  const startJoin = () => {
    if (user && !needsName) router.push('/join');
    else {
      setIdentityError(null);
      setIdentityFor('join');
    }
  };

  const handleIdentity = async (name: string) => {
    if (identitySaving) return;
    setIdentitySaving(true);
    setIdentityError(null);
    try {
      await setDisplayName(name);
    } catch {
      setIdentityError('Couldn’t reach the fridge server. Check your connection and try again.');
      setIdentitySaving(false);
      return;
    }
    setIdentitySaving(false);
    setIdentityFor(null);
    router.push('/join');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        <View style={styles.hero}>
          <View style={styles.heroTextWrap}>
            <Text style={styles.kicker}>Fridge Board</Text>
            <Text style={styles.headline}>A fridge for{'\n'}your people.</Text>
            <Text style={styles.subhead}>Just notes. No noise.</Text>
          </View>
        </View>

        <View style={styles.footer}>
          {boardsError ? <Text style={styles.boardsError}>{boardsError}</Text> : null}
          {hasBoards ? (
            <View style={styles.boardsBlock}>
              <Text style={styles.boardsLabel}>Your fridges</Text>
              <ScrollView
                style={styles.boardList}
                contentContainerStyle={styles.boardListContent}
                nestedScrollEnabled
                bounces={false}
                showsVerticalScrollIndicator
              >
                {orderedBoards.map((b) => {
                const isLast = b.id === lastBoardId;
                const count = b.memberCount;
                const meta = isLast
                  ? `Jump back in${
                      count != null
                        ? ` · ${count} ${count === 1 ? 'person' : 'people'}`
                        : ''
                    }`
                  : count != null
                    ? `${count} ${count === 1 ? 'person' : 'people'}`
                    : null;
                return (
                  <Pressable
                    key={b.id}
                    style={[
                      styles.boardRow,
                      isLast && {
                        backgroundColor: boardColors[b.color],
                        borderColor: boardColors[b.color],
                      },
                    ]}
                    onPress={() => router.push(`/board/${b.id}`)}
                    accessibilityRole="button"
                    accessibilityLabel={isLast ? `Continue to ${b.name}` : `Open ${b.name}`}
                  >
                    <View style={styles.boardRowText}>
                      <Text
                        style={[styles.boardRowName, isLast && { color: doorInk(b.color) }]}
                        numberOfLines={1}
                      >
                        {b.name}
                      </Text>
                      {meta ? (
                        <Text
                          style={[styles.boardRowMeta, isLast && { color: doorSoft(b.color) }]}
                          numberOfLines={1}
                        >
                          {meta}
                        </Text>
                      ) : null}
                    </View>
                    <Text
                      style={[styles.boardRowChevron, isLast && { color: doorInk(b.color) }]}
                    >
                      ›
                    </Text>
                  </Pressable>
                );
                })}
              </ScrollView>
            </View>
          ) : null}
          {showSavePrompt && user?.isAnonymous ? (
            <View style={styles.prompt}>
              <Text style={styles.promptText}>Save your account so you don’t lose your fridges.</Text>
              <View style={styles.promptActions}>
                <Pressable onPress={dismissSavePrompt} hitSlop={8}>
                  <Text style={styles.promptDismiss}>Not now</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    dismissSavePrompt();
                    router.push('/profile');
                  }}
                  hitSlop={8}
                >
                  <Text style={styles.promptSave}>Save your account</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
          <Button label="Create a fridge" onPress={startCreate} />
          <Button label="Join a fridge" variant="leaf" onPress={startJoin} />
          <Pressable onPress={() => router.push('/profile')} style={styles.you} hitSlop={8}>
            <Text style={styles.youText}>You · {user?.displayName ?? 'Someone'}</Text>
          </Pressable>
          {user && user.isAnonymous ? (
            <Pressable onPress={() => router.push('/profile')} style={styles.you} hitSlop={8}>
              <Text style={styles.signInText}>Save your account</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      <IdentitySheet
        visible={identityFor !== null}
        onDone={handleIdentity}
        submitting={identitySaving}
        error={identityError}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, justifyContent: 'space-between', paddingHorizontal: 24 },
  hero: { flex: 1, justifyContent: 'center', paddingVertical: 40 },
  heroTextWrap: { paddingHorizontal: 4, paddingTop: 48 },
  kicker: {
    fontFamily: fonts.ui.bold,
    fontSize: 13,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: colors.pine,
    marginBottom: 12,
  },
  headline: { fontFamily: fonts.hand.bold, fontSize: 54, lineHeight: 56, color: colors.pine },
  subhead: { fontFamily: fonts.ui.regular, fontSize: 17, color: colors.inkSoft, marginTop: 14 },
  footer: { gap: 12, paddingBottom: 24 },
  boardsError: {
    fontFamily: fonts.ui.regular,
    fontSize: 13,
    color: colors.danger,
    marginBottom: 8,
  },
  boardsBlock: { gap: 8, marginBottom: 8 },
  boardList: { maxHeight: 300 },
  boardListContent: { gap: 8, paddingBottom: 2 },
  boardsLabel: {
    fontFamily: fonts.ui.bold,
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.inkFaint,
    marginBottom: 2,
  },
  boardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  boardRowText: { flex: 1 },
  boardRowName: { fontFamily: fonts.hand.bold, fontSize: 22, color: colors.pine },
  boardRowMeta: { fontFamily: fonts.ui.regular, fontSize: 13, color: colors.inkSoft, marginTop: 1 },
  boardRowChevron: { fontSize: 22, color: colors.inkFaint },
  prompt: {
    backgroundColor: colors.highlight,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  promptText: { fontFamily: fonts.ui.semibold, fontSize: 14, color: colors.ink },
  promptActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 18, marginTop: 10 },
  promptDismiss: { fontFamily: fonts.ui.semibold, fontSize: 14, color: colors.inkSoft },
  promptSave: { fontFamily: fonts.ui.bold, fontSize: 14, color: colors.accentDeep },
  you: { alignSelf: 'center', paddingVertical: 10 },
  youText: { fontFamily: fonts.ui.semibold, fontSize: 14, color: colors.inkSoft },
  signInText: { fontFamily: fonts.ui.bold, fontSize: 14, color: colors.accentDeep },
});
