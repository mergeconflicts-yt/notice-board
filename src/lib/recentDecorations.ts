import AsyncStorage from '@react-native-async-storage/async-storage';

/** Last decorations a person added from the tray, most recent first. Kept per
 *  user (the inventory is shared across their boards) so the tray can open
 *  with a quick-access row. */
const PREFIX = 'notice.recentDecorations.v1';
export const RECENT_LIMIT = 10;

function key(userId: string | null): string {
  return `${PREFIX}:${userId ?? 'anon'}`;
}

export async function readRecentDecorations(userId: string | null): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(key(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string').slice(0, RECENT_LIMIT);
  } catch {
    return [];
  }
}

export async function writeRecentDecorations(
  userId: string | null,
  artIds: string[],
): Promise<void> {
  try {
    await AsyncStorage.setItem(key(userId), JSON.stringify(artIds.slice(0, RECENT_LIMIT)));
  } catch {
    // Recency is a convenience; a failed write is harmless.
  }
}
