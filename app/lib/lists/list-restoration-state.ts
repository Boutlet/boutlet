type RestorationState = { owner: object; restoring: boolean };

// A scrollport can contain several feeds. Pause their preloading together while
// its current route restores an anchor, without making every scroll rerender React.
const states = new WeakMap<HTMLElement, RestorationState>();
const listeners = new WeakMap<HTMLElement, Set<() => void>>();

function notify(root: HTMLElement) {
  for (const listener of [...(listeners.get(root) ?? [])]) listener();
}

export function isListScrollRestoring(root: HTMLElement): boolean {
  return states.get(root)?.restoring ?? false;
}

export function subscribeListScrollRestoration(
  root: HTMLElement,
  listener: () => void,
): () => void {
  const callbacks = listeners.get(root) ?? new Set<() => void>();
  callbacks.add(listener);
  listeners.set(root, callbacks);
  return () => {
    callbacks.delete(listener);
    if (!callbacks.size && listeners.get(root) === callbacks) listeners.delete(root);
  };
}

/** Claim on route restore intent, even before the list's initial data is ready. */
export function claimListScrollRestoration(
  root: HTMLElement,
  owner: object,
  restoring: boolean,
) {
  const previous = isListScrollRestoring(root);
  states.set(root, { owner, restoring });
  if (previous !== restoring) notify(root);
}

/** A previous route's timeout/cleanup cannot release the next route's gate. */
export function setListScrollRestoring(
  root: HTMLElement,
  owner: object,
  restoring: boolean,
) {
  const state = states.get(root);
  if (!state || state.owner !== owner || state.restoring === restoring) return;
  state.restoring = restoring;
  notify(root);
}

export function releaseListScrollRestoration(root: HTMLElement, owner: object) {
  const state = states.get(root);
  if (!state || state.owner !== owner) return;
  states.delete(root);
  if (state.restoring) notify(root);
}
