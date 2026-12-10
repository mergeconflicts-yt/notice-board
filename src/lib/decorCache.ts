import AsyncStorage from '@react-native-async-storage/async-storage';
import { LargeSecureStore } from './secureStore';
import type { Magnet, PackArt } from '../types';

/** Offline copies for the decorations layer. Pack art is public and global;
 *  magnet positions are per user + board, like the board snapshot, and can
 *  carry a gift note — so those rows are encrypted at rest. */
const ART_KEY = 'notice.packArt.v1';
const MAGNET_PREFIX = 'notice.magnets.v1';

function magnetKey(userId: string | null, boardId: string): string {
  return `${MAGNET_PREFIX}:${userId ?? 'anon'}:${boardId}`;
}

function isPackArt(value: unknown): value is PackArt {
  if (!value || typeof value !== 'object') return false;
  const art = value as Partial<PackArt>;
  return (
    typeof art.artId === 'string' &&
    typeof art.packId === 'string' &&
    typeof art.kind === 'string' &&
    typeof art.path === 'string'
  );
}

export async function readPackArtCache(): Promise<PackArt[] | null> {
  try {
    const raw = await AsyncStorage.getItem(ART_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isPackArt)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function writePackArtCache(art: PackArt[]): Promise<void> {
  try {
    await AsyncStorage.setItem(ART_KEY, JSON.stringify(art));
  } catch {
    // Best-effort offline copy.
  }
}

export async function readMagnetsCache(
  userId: string | null,
  boardId: string,
): Promise<Magnet[] | null> {
  try {
    const raw = await LargeSecureStore.getItem(magnetKey(userId, boardId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const valid = parsed.every(
      (magnet) =>
        magnet &&
        typeof magnet === 'object' &&
        typeof (magnet as Magnet).id === 'string' &&
        typeof (magnet as Magnet).artId === 'string' &&
        typeof (magnet as Magnet).x === 'number' &&
        typeof (magnet as Magnet).y === 'number',
    );
    return valid ? (parsed as Magnet[]) : null;
  } catch {
    return null;
  }
}

export async function writeMagnetsCache(
  userId: string | null,
  boardId: string,
  magnets: Magnet[],
): Promise<void> {
  try {
    await LargeSecureStore.setItem(magnetKey(userId, boardId), JSON.stringify(magnets));
  } catch {
    // Best-effort offline copy.
  }
}

export async function clearMagnetsCache(
  userId: string | null,
  boardId: string,
): Promise<void> {
  try {
    await LargeSecureStore.removeItem(magnetKey(userId, boardId));
  } catch {
    // Nothing to clear.
  }
}
