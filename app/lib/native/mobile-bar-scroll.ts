export const MOBILE_BAR_SCROLL_DISTANCE = 16;

export type MobileBarScrollMetrics = {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
};

export type MobileBarScrollState = MobileBarScrollMetrics & {
  visible: boolean;
  direction: -1 | 0 | 1;
  distance: number;
};

function metrics(value: MobileBarScrollMetrics): MobileBarScrollMetrics {
  const scrollHeight = Math.max(0, value.scrollHeight);
  const clientHeight = Math.max(0, value.clientHeight);
  const max = Math.max(0, scrollHeight - clientHeight);
  return {
    scrollTop: Math.max(0, Math.min(value.scrollTop, max)),
    scrollHeight,
    clientHeight,
  };
}

/** Route changes and restored positions always start with the bar shown. */
export function initialMobileBarScrollState(
  value: MobileBarScrollMetrics,
): MobileBarScrollState {
  return { ...metrics(value), visible: true, direction: 0, distance: 0 };
}

export function nextMobileBarScrollState(
  state: MobileBarScrollState,
  value: MobileBarScrollMetrics,
  {
    userScroll,
    geometryChanged = false,
  }: { userScroll: boolean; geometryChanged?: boolean },
): MobileBarScrollState {
  const next = metrics(value);
  // Restoration, layout shifts and resize clamping establish a new baseline;
  // they cannot manufacture upward/downward intent.
  if (
    !userScroll ||
    geometryChanged ||
    state.scrollHeight !== next.scrollHeight ||
    state.clientHeight !== next.clientHeight
  ) {
    return { ...next, visible: state.visible, direction: 0, distance: 0 };
  }
  if (next.scrollTop === 0) return { ...next, visible: true, direction: 0, distance: 0 };
  const delta = next.scrollTop - state.scrollTop;
  if (delta === 0) return { ...state, ...next };
  const direction = delta > 0 ? 1 : -1;
  const distance = (direction === state.direction ? state.distance : 0) + Math.abs(delta);
  const visible = distance >= MOBILE_BAR_SCROLL_DISTANCE ? direction < 0 : state.visible;
  return { ...next, visible, direction, distance };
}
