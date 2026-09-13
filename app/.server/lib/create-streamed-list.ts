// This deadline leaves time for React Router to serialize the rejected boundary.
export const LIST_QUERY_TIMEOUT_MS = 8_000;
export const LIST_STREAM_TIMEOUT_MS = 10_000;

export class ListQueryTimeoutError extends Error {
  readonly status = 504;

  constructor() {
    super('The list request timed out. Please try again.');
    this.name = 'ListQueryTimeoutError';
  }
}

type StreamedListOptions<T> = {
  signal: AbortSignal;
  load: (signal: AbortSignal) => Promise<T>;
  reportError: (error: unknown) => void | Promise<void>;
  timeoutMs?: number;
};

/** Return the observed promise itself; do not await it in the route loader. */
export function createStreamedList<T>({
  signal,
  load,
  reportError,
  timeoutMs = LIST_QUERY_TIMEOUT_MS,
}: StreamedListOptions<T>): Promise<T> {
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let rejectPending: (reason: unknown) => void;
  const onAbort = () => {
    const reason = signal.reason ?? new DOMException('Request aborted', 'AbortError');
    controller.abort(reason);
    rejectPending(reason);
  };

  const pending = new Promise<T>((resolve, reject) => {
    rejectPending = reject;
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener('abort', onAbort, { once: true });
    timeout = setTimeout(() => {
      const error = new ListQueryTimeoutError();
      controller.abort(error);
      reject(error);
    }, timeoutMs);
    // The rejection branch also observes a late DB failure after timeout/abort.
    void Promise.resolve()
      .then(() => {
        controller.signal.throwIfAborted();
        return load(controller.signal);
      })
      .then(resolve, reject);
  });

  const observed = pending.then(
    (value) => {
      clearTimeout(timeout);
      signal.removeEventListener('abort', onAbort);
      return value;
    },
    (error) => {
      clearTimeout(timeout);
      signal.removeEventListener('abort', onAbort);
      // Persisting diagnostics must never hold up the error UI or replace its error.
      if (!signal.aborted) {
        void Promise.resolve()
          .then(() => reportError(error))
          .catch(() => undefined);
      }
      throw error;
    },
  );
  // A sibling/root loader can still be awaiting authentication when this rejects.
  // Preserve rejection for Await while preventing an unhandled-rejection gap.
  void observed.catch(() => undefined);
  return observed;
}
