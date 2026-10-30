import { withTimeoutSignal } from '~/lib/fetch';

/** The session owns the activity target. The viewer header only rejects a request
 * started before an account change; routes and client timestamps are never sent.
 */
export const USER_ACTIVITY_THROTTLE_MS = 60_000;
export const USER_ACTIVITY_RETRY_MS = 10_000;

export async function recordUserActivity(
  viewerId: string,
  signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<boolean> {
  const deadline = withTimeoutSignal(5_000, signal);
  try {
    const response = await request('/api/users/me/activity', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'X-Boutlet-Activity-Viewer': viewerId,
      },
      body: '{}',
      signal: deadline.signal,
    });
    if (!response.ok) return false;
    const data: unknown = await response.json();
    return (
      !!data &&
      typeof data === 'object' &&
      'recorded' in data &&
      typeof data.recorded === 'boolean' &&
      'lastSeenAt' in data &&
      typeof data.lastSeenAt === 'string' &&
      Number.isFinite(Date.parse(data.lastSeenAt))
    );
  } catch {
    return false;
  } finally {
    deadline.cancel();
  }
}

export function createUserActivityReporter({
  send = recordUserActivity,
  now = () => performance.now(),
  isVisible = () =>
    typeof document !== 'undefined' && document.visibilityState === 'visible',
}: {
  send?: (viewerId: string, signal: AbortSignal) => Promise<boolean>;
  now?: () => number;
  isVisible?: () => boolean;
} = {}) {
  let viewerId: string | null = null;
  let generation = 0;
  let allowedAt = 0;
  let inFlight: { generation: number; controller: AbortController } | null = null;

  const setViewer = (next: string | null) => {
    if (next === viewerId) return;
    generation++;
    inFlight?.controller.abort();
    inFlight = null;
    allowedAt = 0;
    viewerId = next;
  };

  const report = () => {
    if (!viewerId || !isVisible() || inFlight || now() < allowedAt) return;
    const activeViewer = viewerId;
    const active = { generation, controller: new AbortController() };
    inFlight = active;
    void Promise.resolve()
      .then(() => {
        if (active.generation !== generation || active.controller.signal.aborted)
          return false;
        return send(activeViewer, active.controller.signal);
      })
      // Observational failure never blocks navigation or starts an idle retry timer.
      .catch(() => false)
      .then((success) => {
        if (inFlight !== active) return;
        allowedAt =
          now() + (success ? USER_ACTIVITY_THROTTLE_MS : USER_ACTIVITY_RETRY_MS);
        inFlight = null;
      });
  };

  return { setViewer, report, dispose: () => setViewer(null) };
}
