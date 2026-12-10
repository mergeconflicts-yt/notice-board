import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { friendlyMessage, getMyBoards } from '../lib/api';
import { readBoardsCache, writeBoardsCache } from '../lib/boardCache';
import { useSession } from '../store/session';
import { Board } from '../types';

/** The caller's boards (RLS returns only boards they belong to). Loads only
 *  once the session is ready, and reloads when the signed-in user changes. */
export function useMyBoards() {
  const status = useSession((s) => s.status);
  const userId = useSession((s) => s.user?.id ?? null);
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** True once a network list attempt has finished (success or failure). */
  const [refreshed, setRefreshed] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await getMyBoards();
      setBoards(next);
      setError(null);
      void writeBoardsCache(userId, next);
    } catch (e) {
      setError(friendlyMessage(e));
    } finally {
      setLoading(false);
      setRefreshed(true);
    }
  }, [userId]);

  useEffect(() => {
    // Don't query before there's a session to query with.
    if (status !== 'ready' || !userId) return;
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
      try {
        const next = await getMyBoards();
        if (!alive) return;
        setBoards(next);
        setError(null);
        void writeBoardsCache(userId, next);
      } catch (e) {
        if (alive) setError(friendlyMessage(e));
      } finally {
        if (alive) {
          setLoading(false);
          setRefreshed(true);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [status, userId]);

  const reload = useCallback(() => {
    setLoading(true);
    return load();
  }, [load]);

  // A rename/leave/delete elsewhere (or on another device) must show up when
  // the list regains focus — it is not on Realtime.
  useFocusEffect(
    useCallback(() => {
      if (status === 'ready' && userId) void load();
    }, [status, userId, load]),
  );

  return { boards, loading, error, refreshed, reload };
}
