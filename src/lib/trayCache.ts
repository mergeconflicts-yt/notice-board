import AsyncStorage from '@react-native-async-storage/async-storage';
import { boardCanUseMany, getPacks } from './api';
import type { Pack } from '../types';

/** Session cache for the decoration tray. The pack catalogue is global and
 *  rarely changes; pack ownership only changes after a purchase/restore, so we
 *  keep both in memory instead of querying the server every time the sheet
 *  opens. */
export type TrayPack = Pick<
  Pack,
  'id' | 'name' | 'availableUntil' | 'kind'
>;

const ACCESS_TTL = 5 * 60_000;
const OWNERSHIP_KEY = 'notice.trayOwnership.v1';

let packsPromise: Promise<TrayPack[]> | null = null;
let packsValue: TrayPack[] | null = null;

/** Live, non-bundle packs in shop order. Fetched once per session. */
export function loadTrayPacks(): Promise<TrayPack[]> {
  if (!packsPromise) {
    packsPromise = getPacks()
      .then((list) => {
        const packs = list
          .filter((pack) => pack.kind !== 'bundle')
          .map((pack) => ({
            id: pack.id,
            name: pack.name,
            availableUntil: pack.availableUntil,
            kind: pack.kind,
          }));
        packsValue = packs;
        return packs;
      })
      .catch((error) => {
        packsPromise = null; // allow a retry after a failure
        throw error;
      });
  }
  return packsPromise;
}

/** Already-loaded catalogue, for an instant first paint. */
export function getCachedTrayPacks(): TrayPack[] | null {
  return packsValue;
}

type AccessEntry = {
  at: number;
  owned: Record<string, boolean>;
};

const accessCache = new Map<string, AccessEntry>();
const accessInflight = new Map<string, Promise<Record<string, boolean>>>();

function ownershipKey(boardId: string): string {
  return `${OWNERSHIP_KEY}:${boardId}`;
}

function isOwnershipMap(value: unknown): value is Record<string, boolean> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).every(
    (owned) => typeof owned === 'boolean',
  );
}

/** Last known ownership, even if stale. Used to paint owned/premium states
 *  immediately while a fresh result loads in the background. */
export function getCachedTrayOwnership(
  boardId: string,
): Record<string, boolean> | null {
  return accessCache.get(boardId)?.owned ?? null;
}

/** Ownership persisted across app launches, so a cold tray opens with the
 *  right locks instead of waiting on the entitlement RPCs. */
export async function readStoredTrayOwnership(
  boardId: string,
): Promise<Record<string, boolean> | null> {
  try {
    const raw = await AsyncStorage.getItem(ownershipKey(boardId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isOwnershipMap(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function writeStoredTrayOwnership(
  boardId: string,
  owned: Record<string, boolean>,
): Promise<void> {
  try {
    await AsyncStorage.setItem(ownershipKey(boardId), JSON.stringify(owned));
  } catch {
    // Best-effort cache.
  }
}

/** Per-board pack ownership, cached briefly. Pass every pack id so a newly
 *  added pack can't be answered from an older, incomplete map. */
export function loadTrayOwnership(
  boardId: string,
  packIds: string[],
): Promise<Record<string, boolean>> {
  const cached = accessCache.get(boardId);
  if (
    cached &&
    Date.now() - cached.at < ACCESS_TTL &&
    packIds.every((id) => id in cached.owned)
  ) {
    return Promise.resolve(cached.owned);
  }

  const inflight = accessInflight.get(boardId);
  if (inflight) return inflight;

  const request = boardCanUseMany(boardId, packIds)
    .then((map) =>
      packIds.map((id) => ({
        id,
        ok: true,
        owned: id === 'starter' ? true : map[id] === true,
      })),
    )
    .catch(() =>
      packIds.map((id) => ({
        id,
        ok: false,
        owned: false,
      })),
    )
    .then(async (entries) => {
      const previous =
        accessCache.get(boardId)?.owned ?? (await readStoredTrayOwnership(boardId)) ?? {};
      const toCache: Record<string, boolean> = { ...previous };
      const shown: Record<string, boolean> = {};
      let changed = false;
      for (const entry of entries) {
        if (entry.ok) {
          toCache[entry.id] = entry.owned;
          shown[entry.id] = entry.owned;
          changed = true;
        } else {
          // A failed RPC is not proof of "not owned": show the last known
          // value (default false) but never persist/cache the failure.
          delete toCache[entry.id];
          shown[entry.id] = previous[entry.id] ?? false;
        }
      }
      if (changed) {
        accessCache.set(boardId, { at: Date.now(), owned: toCache });
        void writeStoredTrayOwnership(boardId, toCache);
      } else {
        // Keep successful cached values, but drop failed ids so the next open
        // retries them immediately.
        const current = accessCache.get(boardId);
        if (current) {
          accessCache.set(boardId, { at: current.at, owned: toCache });
          void writeStoredTrayOwnership(boardId, toCache);
        }
      }
      return shown;
    })
    .finally(() => {
      accessInflight.delete(boardId);
    });

  accessInflight.set(boardId, request);
  return request;
}

/** Drop cached ownership after a purchase/restore (or for every board). */
export function invalidateTrayOwnership(boardId?: string): void {
  if (boardId) {
    accessCache.delete(boardId);
    void AsyncStorage.removeItem(ownershipKey(boardId)).catch(() => undefined);
  } else {
    accessCache.clear();
    void AsyncStorage.getAllKeys()
      .then((keys) =>
        AsyncStorage.multiRemove(keys.filter((key) => key.startsWith(`${OWNERSHIP_KEY}:`))),
      )
      .catch(() => undefined);
  }
}

/** Drop the cached catalogue (e.g. after a catalog refresh). */
export function invalidateTrayPacks(): void {
  packsPromise = null;
}
