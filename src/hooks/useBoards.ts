import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { friendlyMessage, getMyBoards } from '../lib/api';
import { readBoardsCache, writeBoardsCache } from '../lib/boardCache';
import { useSession } from '../store/session';
import { Board } from '../types';

/**
 * The caller's boards (RLS returns only boards they belong to). One network
 * read per mount/focus:
 *  - the mount effect hydrates the cache and performs the first fetch;
 *  - the first focus is skipped (the mount already fetched);
 *  - later focuses reload.
 * `enabled` lets a hidden sheet stay idle: it only hydrates/fetches when it
 * opens, instead of on every board-screen mount.
 */
export function useMyBoards(options?: { enabled?: boolean }) {
  const enabled = options?.enabled ?? true;
  const status = useSession((s) => s.status);
  const userId = useSession((s) => s.user?.id ?? null);
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** True once a network list attempt has finished (success or failure). */
  const [refreshed, setRefreshed] = useState(false);

  const inFlight = useRef<Promise<void> | null>(null);
  const lastLoad = useRef<{ userId: string | null; at: number }>({ userId: null, at: 0 });
  const firstFocus = useRef(true);

  const load = useCallback(
    async (force = false): Promise<void> => {
      if (inFlight.current) {
        if (!force) return inFlight.current;
        // A mutation happened after the in-flight read started: let it settle,
        // then do one fresh read below.
        await inFlight.current;
      }
      if (
        !force &&
        lastLoad.current.userId === userId &&
        Date.now() - lastLoad.current.at < 1000
      ) {
        return;
      }

      const run = (async () => {
        setLoading(true);
        try {
          const next = await getMyBoards();
          setBoards(next);
          setError(null);
          void writeBoardsCache(userId, next);
        } catch (e) {
          setError(friendlyMessage(e));
        } finally {
          lastLoad.current = { userId, at: Date.now() };
          setLoading(false);
          setRefreshed(true);
        }
      })();

      inFlight.current = run;
      try {
        await run;
      } finally {
        if (inFlight.current === run) inFlight.current = null;
      }
    },
    [userId],
  );

  useEffect(() => {
    // Don't query before there's a session, and stay idle while a hidden sheet
    // is closed.
    if (!enabled || status !== 'ready' || !userId) return;
    let alive = true;
    void (async () => {
      // Show the last list immediately; a server outage then leaves the
      // fridges tappable (their notes come from the per-board snapshot).
      const cached = await readBoardsCache(userId);
      if (!alive) return;
      if (cached && cached.length > 0) {
        setBoards(cached);
        setLoading(false);
      }
      if (alive) await load();
    })();
    return () => {
      alive = false;
    };
  }, [enabled, status, userId, load]);

  const reload = useCallback(() => load(true), [load]);

  // A rename/leave/delete elsewhere (or on another device) must show up when
  // the list regains focus — it is not on Realtime. The first focus follows
  // the mount effect, so skip it to avoid the duplicate read.
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      if (enabled && status === 'ready' && userId) void load();
    }, [enabled, status, userId, load]),
  );

  return { boards, loading, error, refreshed, reload };
}
