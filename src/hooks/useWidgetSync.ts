import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSession } from '../store/session';
import { syncWidgets } from '../lib/widgetSync';

const DEBOUNCE_MS = 1200;

/**
 * Push a fresh widget snapshot while a board or the hub is on screen.
 * `revision` is any value that changes when the visible data changes (the
 * board list or the board's items); the focus effect also refreshes when the
 * screen is returned to. Widget sync is a background nicety, never blocking.
 */
export function useWidgetSync(revision?: unknown): void {
  const status = useSession((s) => s.status);
  const userId = useSession((s) => s.user?.id ?? null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const schedule = useCallback(() => {
    if (status !== 'ready' || !userId) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      void syncWidgets();
    }, DEBOUNCE_MS);
  }, [status, userId]);

  useEffect(() => {
    schedule();
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [revision, schedule]);

  useFocusEffect(
    useCallback(() => {
      schedule();
      return () => {
        if (timer.current) {
          clearTimeout(timer.current);
          timer.current = null;
        }
      };
    }, [schedule]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') schedule();
    });
    return () => subscription.remove();
  }, [schedule]);
}
