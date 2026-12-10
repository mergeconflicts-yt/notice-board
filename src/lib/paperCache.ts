import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PaperOption } from '../types';

/** Last resolved paper options for a board, so notes keep their pack papers
 *  (and holders) when the pack catalogue cannot be read. */
const PREFIX = 'notice.papers.v1';

function key(userId: string | null, boardId: string): string {
  return `${PREFIX}:${userId ?? 'anon'}:${boardId}`;
}

export async function readPapersCache(
  userId: string | null,
  boardId: string,
): Promise<PaperOption[] | null> {
  try {
    const raw = await AsyncStorage.getItem(key(userId, boardId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const valid = parsed.every(
      (option) =>
        option &&
        typeof option === 'object' &&
        typeof (option as PaperOption).key === 'string' &&
        typeof (option as PaperOption).packId === 'string' &&
        typeof (option as PaperOption).bg === 'string' &&
        Array.isArray((option as PaperOption).holders),
    );
    return valid ? (parsed as PaperOption[]) : null;
  } catch {
    return null;
  }
}

export async function writePapersCache(
  userId: string | null,
  boardId: string,
  options: PaperOption[],
): Promise<void> {
  try {
    await AsyncStorage.setItem(key(userId, boardId), JSON.stringify(options));
  } catch {
    // Best-effort offline copy.
  }
}

export async function clearPapersCache(userId: string | null, boardId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key(userId, boardId));
  } catch {
    // Nothing to clear.
  }
}
