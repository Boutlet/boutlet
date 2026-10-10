import type { Theme } from '~/hooks/use-theme';

/** Serialize cookie writes so a slow earlier response cannot restore an old choice. */
export function createThemePersistence(action: string, request: typeof fetch = fetch) {
  let pending = Promise.resolve();
  return (theme: Theme, signal?: AbortSignal): Promise<void> => {
    const save = pending.then(async () => {
      const response = await request(action, {
        method: 'POST',
        credentials: 'same-origin',
        ...(signal ? { signal } : {}),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme }),
      });
      if (!response.ok)
        throw new Error(`Theme preference save failed (${response.status})`);
    });
    // A failed save must not block the next user selection.
    pending = save.catch(() => undefined);
    return save;
  };
}
