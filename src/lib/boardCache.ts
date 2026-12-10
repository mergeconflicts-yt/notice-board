import { LargeSecureStore } from './secureStore';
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
 * Only the data needed to draw the board is stored; writes still require the
 * server, and a real access failure clears the snapshot.
 */
const PREFIX = 'notice.board.v1';
const BOARDS_PREFIX = 'notice.boards.v1';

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
    return isSnapshot(parsed, boardId) ? parsed : null;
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
    await LargeSecureStore.setItem(
      cacheKey(userId, boardId),
      JSON.stringify({ ...data, savedAt: Date.now() }),
    );
  } catch {
    // A full disk or a quota error only costs the offline copy.
  }
}

export async function clearBoardCache(userId: string | null, boardId: string): Promise<void> {
  try {
    await LargeSecureStore.removeItem(cacheKey(userId, boardId));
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
