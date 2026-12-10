import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Caches that carry one account's board data. They are keyed by user id (or
 * `anon` before the first real session), so a new account cannot read the old
 * rows — but the ciphertext/JSON must not stay on disk after the identity is
 * abandoned either. Sign-out, account deletion and "start fresh" clear both
 * the current id and the pre-session `anon` rows.
 */
const PER_USER_PREFIXES = [
  'notice.board.v1', // per-board snapshot (encrypted; note text + members)
  'notice.boards.v1', // board list
  'notice.papers.v1', // per-board paper options
  'notice.magnets.v1', // per-board magnet positions
  'notice.recentDecorations.v1',
  'notice.shop.v1',
];

const GLOBAL_KEYS = ['notice.lastBoardId'];

export async function clearUserCaches(userId: string | null): Promise<void> {
  try {
    const ids = [...new Set([userId, 'anon'].filter((id): id is string => !!id))];
    const keys = await AsyncStorage.getAllKeys();
    const doomed = keys.filter(
      (key) =>
        GLOBAL_KEYS.includes(key) ||
        PER_USER_PREFIXES.some((prefix) =>
          ids.some((id) => key === `${prefix}:${id}` || key.startsWith(`${prefix}:${id}:`)),
        ),
    );
    if (doomed.length > 0) await AsyncStorage.multiRemove(doomed);
  } catch {
    // Best effort: the next session's keys are namespaced by its own id.
  }
}
