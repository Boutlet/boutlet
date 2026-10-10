import { useCallback, useMemo, useSyncExternalStore } from 'react';

type NotificationCalendar = { now: number; timeZone: string };
const MINUTE = 60_000;
let browserSnapshot: NotificationCalendar | undefined;

function getBrowserSnapshot() {
  const now = Math.floor(Date.now() / MINUTE) * MINUTE;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  if (browserSnapshot?.now !== now || browserSnapshot.timeZone !== timeZone)
    browserSnapshot = { now, timeZone };
  return browserSnapshot;
}

function subscribe(listener: () => void) {
  const interval = window.setInterval(listener, MINUTE);
  const resume = () => {
    if (!document.hidden) listener();
  };
  document.addEventListener('visibilitychange', resume);
  return () => {
    window.clearInterval(interval);
    document.removeEventListener('visibilitychange', resume);
  };
}

/** Use the loader's UTC snapshot for hydration, then the viewer's local calendar. */
export function useNotificationCalendar(snapshotAsOf?: string) {
  const serverSnapshot = useMemo(() => {
    const timestamp = snapshotAsOf ? Date.parse(snapshotAsOf) : NaN;
    return {
      now: Number.isFinite(timestamp) ? timestamp : 0,
      timeZone: 'UTC',
    };
  }, [snapshotAsOf]);
  const getServerSnapshot = useCallback(() => serverSnapshot, [serverSnapshot]);
  return useSyncExternalStore(subscribe, getBrowserSnapshot, getServerSnapshot);
}
