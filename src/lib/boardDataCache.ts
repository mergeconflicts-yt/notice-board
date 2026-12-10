import { clearBoardCache, removeBoardFromListCache } from './boardCache';
import { clearMagnetsCache } from './decorCache';
import { clearPapersCache } from './paperCache';
import { clearBoardPhotoCache } from './photoCache';

/** Drop every cached artefact for one board: the offline snapshot, paper
 *  options, magnet positions, downloaded photo files, and its row in the
 *  cached board list. Used when a board is left/deleted, or when the server
 *  reports that access has been lost. */
export async function clearBoardDataCache(
  userId: string | null,
  boardId: string,
): Promise<void> {
  await Promise.allSettled([
    clearBoardCache(userId, boardId),
    removeBoardFromListCache(userId, boardId),
    clearPapersCache(userId, boardId),
    clearMagnetsCache(userId, boardId),
    clearBoardPhotoCache(boardId),
  ]);
}
