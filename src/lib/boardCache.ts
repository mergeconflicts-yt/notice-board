import AsyncStorage from '@react-native-async-storage/async-storage';
import { LargeSecureStore } from './secureStore';
import { encodeJsonChunk, joinJsonChunks, splitJsonChunks } from './jsonChunks';
import type { Board, BoardMember, ItemWithAuthor, ListEntry } from '../types';

/**
 * Last-known board snapshot, so a cold start with no server still paints the
 * fridge. Keyed by user + board: an account switch can never read the previous
 * account's notes, and the store reset on sign-out drops the in-memory view.
 *
 * The snapshot contains note text and member names, so it is encrypted at rest
 * with the same keychain-held key as the session (LargeSecureStore). Sign-out
 * and account deletion also delete the ciphertext keys themselves.
 *
 * Android AsyncStorage rows fail near 2 MB and hex-encoded ciphertext doubles
 * the size, so a snapshot is split across small encrypted chunk rows with a
 * tiny manifest. A board too large to cache safely loses only its offline
 * snapshot; it is never written as one oversized row.
 *
 * Only the data needed to draw the board is stored; writes still require the
 * server, and a real access failure clears the snapshot.
 */
const PREFIX = 'notice.board.v1';
const BOARDS_PREFIX = 'notice.boards.v1';
const SNAPSHOT_CHUNK = 300_000;
const MAX_SNAPSHOT_CHARS = 4_000_000;
const SNAPSHOT_VERSION = 2;

function boardsKey(userId: string | null): string {
  return `${BOARDS_PREFIX}:${userId ?? 'anon'}`;
}

export async function readBoardsCache(userId: string | null): Promise<Board[] | null> {
  try {
    const raw = await LargeSecureStore.getItem(boardsKey(userId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const boards = (parsed as { boards?: unknown }).boards;
    if (!Array.isArray(boards)) return null;
    if (
      !boards.every(
        (board) =>
          board &&
          typeof board === 'object' &&
          typeof (board as Board).id === 'string' &&
          typeof (board as Board).name === 'string',
      )
    ) {
      return null;
    }
    return boards as Board[];
  } catch {
    return null;
  }
}

export async function writeBoardsCache(
  userId: string | null,
  boards: Board[],
): Promise<void> {
  try {
    await LargeSecureStore.setItem(
      boardsKey(userId),
      JSON.stringify({ boards, savedAt: Date.now() }),
    );
  } catch {
    // Offline copy is best-effort.
  }
}

export type BoardCacheSnapshot = {
  board: Board;
  members: BoardMember[];
  items: ItemWithAuthor[];
  entries: ListEntry[];
  savedAt: number;
};

function cacheKey(userId: string | null, boardId: string): string {
  return `${PREFIX}:${userId ?? 'anon'}:${boardId}`;
}

function isSnapshot(value: unknown, boardId: string): value is BoardCacheSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snap = value as Partial<BoardCacheSnapshot>;
  return (
    !!snap.board &&
    typeof snap.board === 'object' &&
    snap.board.id === boardId &&
    Array.isArray(snap.members) &&
    Array.isArray(snap.items) &&
    Array.isArray(snap.entries) &&
    typeof snap.savedAt === 'number'
  );
}

export async function readBoardCache(
  userId: string | null,
  boardId: string,
): Promise<BoardCacheSnapshot | null> {
  try {
    const raw = await LargeSecureStore.getItem(cacheKey(userId, boardId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (isSnapshot(parsed, boardId)) return parsed;

    // Chunked snapshot manifest.
    if (
      parsed &&
      typeof parsed === 'object' &&
      (parsed as { v?: unknown }).v === SNAPSHOT_VERSION &&
      typeof (parsed as { chunks?: unknown }).chunks === 'number'
    ) {
      const count = (parsed as { chunks: number }).chunks;
      if (!Number.isInteger(count) || count < 1 || count > 64) return null;
      const parts = await Promise.all(
        Array.from({ length: count }, (_, index) =>
          LargeSecureStore.getItem(`${cacheKey(userId, boardId)}.chunk.${index}`),
        ),
      );
      const joined = joinJsonChunks(parts);
      if (joined === null) return null;
      const snapshot: unknown = JSON.parse(joined);
      return isSnapshot(snapshot, boardId) ? snapshot : null;
    }
    return null;
  } catch {
    return null;
  }
}

export async function writeBoardCache(
  userId: string | null,
  boardId: string,
  data: Omit<BoardCacheSnapshot, 'savedAt'>,
): Promise<void> {
  try {
    const json = JSON.stringify({ ...data, savedAt: Date.now() });
    if (json.length > MAX_SNAPSHOT_CHARS) {
      // Huge boards are rare; keep the app responsive and avoid a write that
      // AsyncStorage would reject. The server remains the source of truth.
      return;
    }
    const key = cacheKey(userId, boardId);
    const chunks = splitJsonChunks(json, SNAPSHOT_CHUNK);

    // Write chunks first, then the manifest. Each chunk is stored as a JSON
    // string literal because LargeSecureStore only decrypts valid JSON. A
    // crash leaves the old manifest (or none) pointing at complete old data;
    // stale chunks are swept.
    await Promise.all(
      chunks.map((chunk, index) =>
        LargeSecureStore.setItem(`${key}.chunk.${index}`, encodeJsonChunk(chunk)),
      ),
    );
    await LargeSecureStore.setItem(
      key,
      JSON.stringify({ v: SNAPSHOT_VERSION, chunks: chunks.length }),
    );

    const allKeys = await AsyncStorage.getAllKeys();
    const stale = allKeys.filter((stored) => {
      if (!stored.startsWith(`${key}.chunk.`)) return false;
      const index = Number(stored.slice(`${key}.chunk.`.length));
      return !Number.isInteger(index) || index >= chunks.length;
    });
    if (stale.length > 0) await AsyncStorage.multiRemove(stale);
  } catch {
    // A full disk or a quota error only costs the offline copy.
  }
}

export async function clearBoardCache(userId: string | null, boardId: string): Promise<void> {
  const key = cacheKey(userId, boardId);
  try {
    await LargeSecureStore.removeItem(key);
    const allKeys = await AsyncStorage.getAllKeys();
    const chunks = allKeys.filter((stored) => stored.startsWith(`${key}.chunk.`));
    if (chunks.length > 0) await AsyncStorage.multiRemove(chunks);
  } catch {
    // Nothing to do; the key will overwrite next time.
  }
}

/** Remove one board from the cached list (leave/delete/access lost), so an
 *  offline launch cannot still offer a board the user no longer belongs to. */
export async function removeBoardFromListCache(
  userId: string | null,
  boardId: string,
): Promise<void> {
  const boards = await readBoardsCache(userId);
  if (!boards) return;
  const next = boards.filter((board) => board.id !== boardId);
  if (next.length === boards.length) return;
  await writeBoardsCache(userId, next);
}
