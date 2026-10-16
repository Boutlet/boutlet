import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import { useLocation } from 'react-router';

import {
  acquireNativeMobileBarOverlayLease,
  hasNativeMobileBarOverlayProtocol,
  type NativeMobileBarOverlayLease,
} from '~/lib/native/mobile-bar-overlay';

type Phase = 'waiting' | 'open' | 'closing';
type Session = {
  lease: NativeMobileBarOverlayLease | null;
  phase: Phase;
  locationKey: string;
  exposed: boolean;
};
type Gate = { id: string | null; phase: Phase | 'idle'; locationKey: string | null };
const IDLE: Gate = { id: null, phase: 'idle', locationKey: null };

export type NativeMobileOverlayGateOptions = {
  /** Keep query-driven controls open while navigating within the same pathname. */
  navigationScope?: 'entry' | 'pathname';
};

function createGateStore() {
  let snapshot = IDLE;
  const subscribers = new Set<() => void>();
  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => IDLE,
    subscribe: (subscriber: () => void) => {
      subscribers.add(subscriber);
      return () => subscribers.delete(subscriber);
    },
    publish: (next: Gate) => {
      if (snapshot === next) return;
      snapshot = next;
      for (const subscriber of subscribers) subscriber();
    },
  };
}

/** Wait for native removal before opening, and retain its lock through closing. */
export function useNativeMobileOverlayGate(
  requestedOpen: boolean,
  onCancel: () => void,
  shellKey?: string | boolean,
  { navigationScope = 'entry' }: NativeMobileOverlayGateOptions = {},
) {
  const location = useLocation();
  const locationKey =
    navigationScope === 'pathname'
      ? `pathname:${location.pathname}`
      : `entry:${location.key}`;
  const supported = hasNativeMobileBarOverlayProtocol();
  // The snapshot follows an external native lease, including ACK and teardown.
  const store = useMemo(() => createGateStore(), []);
  const gate = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  const session = useRef<Session | null>(null);
  const mounted = useRef(false);
  const requested = useRef(requestedOpen);
  const cancel = useRef(onCancel);
  const currentLocation = useRef(locationKey);
  const previousLocation = useRef(locationKey);
  const previousShell = useRef(shellKey);
  useLayoutEffect(() => {
    requested.current = requestedOpen;
    cancel.current = onCancel;
    currentLocation.current = locationKey;
  }, [requestedOpen, onCancel, locationKey]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      session.current?.lease?.release();
      session.current = null;
    };
  }, []);

  useEffect(() => {
    const shellChanged = previousShell.current !== shellKey;
    previousShell.current = shellKey;
    if (previousLocation.current !== locationKey) {
      previousLocation.current = locationKey;
      session.current?.lease?.release();
      session.current = null;
      store.publish(IDLE);
      if (requestedOpen) cancel.current();
      return;
    }
    const active = session.current;
    if (!requestedOpen || !supported) {
      if (!active) return;
      if (!supported || active.phase === 'waiting' || !active.exposed || shellChanged) {
        active.lease?.release();
        session.current = null;
        store.publish(IDLE);
      } else if (active.phase === 'open') {
        active.phase = 'closing';
        store.publish({ id: active.lease?.id ?? null, phase: 'closing', locationKey });
      }
      return;
    }
    if (active) {
      // A reopen during the closing animation keeps the same hidden lease.
      if (active.phase === 'closing') {
        active.phase = 'open';
        store.publish({ id: active.lease?.id ?? null, phase: 'open', locationKey });
      }
      return;
    }
    const next: Session = { lease: null, phase: 'waiting', locationKey, exposed: false };
    session.current = next;
    const lease = acquireNativeMobileBarOverlayLease(() => {
      if (session.current !== next || !mounted.current) return;
      if (next.phase === 'waiting' || !next.exposed) {
        next.lease?.release();
        session.current = null;
        store.publish(IDLE);
      }
      // For an already open overlay, its controlled owner closes it. Keep the
      // lease through that actual closing completion rather than racing props.
      cancel.current();
    });
    next.lease = lease;
    if (!lease) {
      session.current = null;
      store.publish(IDLE);
      return;
    }
    // A synchronous bridge failure/dismiss can cancel during acquisition.
    if (session.current !== next) {
      lease.release();
      return;
    }
    store.publish({ id: lease.id, phase: 'waiting', locationKey });
    void lease.hidden.then((hidden) => {
      if (!mounted.current || session.current !== next) return;
      if (!hidden || !requested.current || currentLocation.current !== next.locationKey) {
        lease.release();
        session.current = null;
        store.publish(IDLE);
        return;
      }
      next.phase = 'open';
      store.publish({ id: lease.id, phase: 'open', locationKey });
    });
  }, [requestedOpen, supported, locationKey, shellKey, store]);

  const onOpenChangeComplete = useCallback(
    (open: boolean) => {
      const active = session.current;
      if (open || requested.current || !active) return;
      active.lease?.release();
      session.current = null;
      store.publish(IDLE);
    },
    [store],
  );

  const open =
    requestedOpen &&
    (!supported || (gate.phase === 'open' && gate.locationKey === locationKey));
  useLayoutEffect(() => {
    // ACK and a controlled close can be batched before the shell ever opens.
    // Only a committed open needs a closing-completion callback to release.
    if (open && session.current?.lease?.id === gate.id) {
      session.current.exposed = true;
    }
  }, [open, gate.id]);

  return { open, onOpenChangeComplete };
}
