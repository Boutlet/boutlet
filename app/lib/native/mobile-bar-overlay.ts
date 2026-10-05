import { hasNativeMobileBarBridge } from './mobile-navigation';

export const NATIVE_MOBILE_BAR_OVERLAY_HIDDEN_EVENT = 'boutlet:mobile-bar-overlay-hidden';
export const NATIVE_MOBILE_BAR_OVERLAY_DISMISS_EVENT =
  'boutlet:mobile-bar-overlay-dismiss';
export const NATIVE_MOBILE_BAR_OVERLAY_ACK_TIMEOUT = 5000;

type OverlayBridgeWindow = Window & {
  __boutletNativeBarLayout?: { overlayProtocol?: unknown };
  ReactNativeWebView?: { postMessage: (message: string) => void };
};

export type NativeMobileBarOverlayLease = {
  id: string;
  /** True only after native confirms that its bar and inset have been removed. */
  hidden: Promise<boolean>;
  release: () => void;
};

type ActiveLease = {
  lease: NativeMobileBarOverlayLease;
  acknowledged: boolean;
  cancelled: boolean;
  resolve: (hidden: boolean) => void;
  cancel?: () => void;
  timer?: ReturnType<typeof setTimeout>;
};

const leases = new Map<string, ActiveLease>();
const subscribers = new Set<() => void>();
let sequence = 0;

export function hasNativeMobileBarOverlayProtocol(): boolean {
  return (
    hasNativeMobileBarBridge() &&
    (window as OverlayBridgeWindow).__boutletNativeBarLayout?.overlayProtocol === 1
  );
}

export function activeNativeMobileBarOverlayCount(): number {
  return leases.size;
}

export function subscribeNativeMobileBarOverlays(subscriber: () => void): () => void {
  subscribers.add(subscriber);
  return () => subscribers.delete(subscriber);
}

function notify() {
  for (const subscriber of subscribers) subscriber();
}

function post(id: string, active: boolean) {
  (window as OverlayBridgeWindow).ReactNativeWebView?.postMessage(
    JSON.stringify({ type: 'boutlet:mobile-bar-overlay', id, active }),
  );
}

function eventId(event: Event): string | null {
  if (!(event instanceof CustomEvent)) return null;
  const id = (event.detail as { id?: unknown } | null)?.id;
  return typeof id === 'string' && /^[A-Za-z0-9:_-]{1,128}$/.test(id) ? id : null;
}

function onHidden(event: Event) {
  const id = eventId(event);
  const active = id ? leases.get(id) : null;
  if (!active || active.acknowledged || active.cancelled) return;
  active.acknowledged = true;
  clearTimeout(active.timer);
  active.resolve(true);
}

function onDismiss(event: Event) {
  const id = eventId(event);
  const active = id ? leases.get(id) : null;
  if (!active || active.cancelled) return;
  active.cancelled = true;
  // Before opening, release immediately. An open sheet retains its lease while
  // closing; its gate releases on Drawer/Dialog/Popover closing completion.
  if (!active.acknowledged) active.lease.release();
  active.cancel?.();
}

/** Browser/legacy callers return null and keep their current overlay behavior. */
export function acquireNativeMobileBarOverlayLease(
  onCancel?: () => void,
): NativeMobileBarOverlayLease | null {
  if (!hasNativeMobileBarOverlayProtocol()) return null;
  // UI correlation only, not an authentication token or stored identifier.
  const id = `overlay:${Date.now().toString(36)}:${(++sequence).toString(36)}`;
  let resolve!: (hidden: boolean) => void;
  const hidden = new Promise<boolean>((complete) => {
    resolve = complete;
  });
  const release = () => {
    const active = leases.get(id);
    if (!active) return;
    leases.delete(id);
    clearTimeout(active.timer);
    active.resolve(false);
    if (!leases.size) {
      window.removeEventListener(NATIVE_MOBILE_BAR_OVERLAY_HIDDEN_EVENT, onHidden);
      window.removeEventListener(NATIVE_MOBILE_BAR_OVERLAY_DISMISS_EVENT, onDismiss);
    }
    notify();
    try {
      post(id, false);
    } catch {
      // Document/process teardown can remove its bridge before cleanup runs.
    }
  };
  const lease = { id, hidden, release };
  const active: ActiveLease = {
    lease,
    acknowledged: false,
    cancelled: false,
    resolve,
    cancel: onCancel,
  };
  if (!leases.size) {
    window.addEventListener(NATIVE_MOBILE_BAR_OVERLAY_HIDDEN_EVENT, onHidden);
    window.addEventListener(NATIVE_MOBILE_BAR_OVERLAY_DISMISS_EVENT, onDismiss);
  }
  leases.set(id, active);
  active.timer = setTimeout(() => {
    if (!leases.has(id) || active.acknowledged) return;
    active.cancelled = true;
    release();
    onCancel?.();
  }, NATIVE_MOBILE_BAR_OVERLAY_ACK_TIMEOUT);
  notify();
  try {
    post(id, true);
  } catch {
    active.cancelled = true;
    release();
    onCancel?.();
  }
  return lease;
}
