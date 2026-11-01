import { type RefObject, useLayoutEffect, useState } from 'react';

import { useVirtualItemRetention } from '~/components/data/virtual-masonry';

import { observeEmbedProximity } from './embed-loading';
import { EmbedRetentionPool } from './embed-retention-pool';

const POINTER_GRACE_MS = 5_000;
const pools = new WeakMap<Window, { pool: EmbedRetentionPool; stop: () => void }>();

function retentionPool(browser: Window) {
  let current = pools.get(browser);
  if (!current) {
    const pool = new EmbedRetentionPool(browser.innerWidth < 768 ? 3 : 6);
    const resize = () => pool.setLimit(browser.innerWidth < 768 ? 3 : 6);
    browser.addEventListener('resize', resize);
    current = { pool, stop: () => browser.removeEventListener('resize', resize) };
    pools.set(browser, current);
  }
  return current;
}

/** Exported for DOM lifecycle tests; warm SDKs never enter this active-viewer pool. */
export function observeEmbedRetention(
  target: HTMLElement,
  notify: (retained: boolean) => void,
  browser: Window,
  observe = observeEmbedProximity,
) {
  const owner = retentionPool(browser);
  const entry = owner.pool.register(notify);
  const document = target.ownerDocument;
  let near = false;
  let held = false;
  let graceUntil = 0;
  let graceTimer: number | undefined;
  let focusTimer: number | undefined;
  let disposed = false;
  const refresh = () => {
    if (disposed) return;
    entry.update({
      near,
      interacting:
        held || target.contains(document.activeElement) || Date.now() < graceUntil,
    });
  };
  const checkFocus = () => {
    browser.clearTimeout(focusTimer);
    // Cross-origin iframe interactions do not bubble. After window blur the
    // owning document's activeElement identifies the focused iframe instead.
    focusTimer = browser.setTimeout(refresh, 0);
  };
  const focus = () => {
    if (target.contains(document.activeElement)) entry.touch();
    refresh();
  };
  const release = () => {
    if (!held) return;
    held = false;
    graceUntil = Date.now() + POINTER_GRACE_MS;
    browser.clearTimeout(graceTimer);
    graceTimer = browser.setTimeout(refresh, POINTER_GRACE_MS);
    refresh();
  };
  const interact = () => {
    held = true;
    entry.touch();
    refresh();
  };
  const blur = () => {
    release();
    checkFocus();
  };
  const stopProximity = observe(
    target,
    (state) => {
      near = state.near;
      refresh();
    },
    browser,
  );
  target.addEventListener('pointerdown', interact, true);
  browser.addEventListener('pointerup', release, true);
  browser.addEventListener('pointercancel', release, true);
  browser.addEventListener('blur', blur);
  browser.addEventListener('focus', checkFocus);
  document.addEventListener('focusin', focus, true);
  document.addEventListener('focusout', checkFocus, true);
  refresh();
  return () => {
    disposed = true;
    stopProximity();
    browser.clearTimeout(graceTimer);
    browser.clearTimeout(focusTimer);
    target.removeEventListener('pointerdown', interact, true);
    browser.removeEventListener('pointerup', release, true);
    browser.removeEventListener('pointercancel', release, true);
    browser.removeEventListener('blur', blur);
    browser.removeEventListener('focus', checkFocus);
    document.removeEventListener('focusin', focus, true);
    document.removeEventListener('focusout', checkFocus, true);
    entry.dispose();
    if (!owner.pool.size) {
      owner.stop();
      pools.delete(browser);
    }
  };
}

/** Keep nearby/engaged viewers, plus a bounded recent cache of far ready viewers. */
export function useEmbedRetention(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
): void {
  const [retained, setRetained] = useState(false);
  useVirtualItemRetention(active && retained);
  useLayoutEffect(() => {
    const target = ref.current;
    if (!target || !active) return;
    let disposed = false;
    const stop = observeEmbedRetention(
      target,
      (next) => {
        if (!disposed) setRetained(next);
      },
      window,
    );
    return () => {
      disposed = true;
      stop();
    };
  }, [active, ref]);
}
