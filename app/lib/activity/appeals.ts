import { safeFetch, throwIfAborted, withTimeoutSignal } from '~/lib/fetch';

export type ActivityAppealInput = {
  submissionId: string;
  decisionId: string;
  reason: string;
};
export type ActivityAppealReceipt = {
  id: string;
  status: 'OPEN' | 'REVIEWING' | 'UPHELD' | 'OVERTURNED' | 'REJECTED';
  createdAt: string;
};
export class ActivityAppealError extends Error {
  constructor(
    public readonly code: string,
    public readonly status?: number,
  ) {
    super(code);
    this.name = 'ActivityAppealError';
  }
}
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const id = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(value);
const statuses = new Set(['OPEN', 'REVIEWING', 'UPHELD', 'OVERTURNED', 'REJECTED']);
const errorCodes = new Set([
  'signal-appeal-invalid',
  'signal-appeal-unavailable',
  'signal-appeal-result-changed',
  'signal-appeal-not-ready',
  'signal-appeal-closed',
  'signal-appeal-already-submitted',
]);

/** A retry targets the same immutable decision; the server deduplicates its receipt. */
export async function submitActivityAppeal(
  input: ActivityAppealInput,
  signal?: AbortSignal,
): Promise<ActivityAppealReceipt> {
  throwIfAborted(signal);
  const reason = input.reason.trim();
  if (!id(input.submissionId) || !id(input.decisionId) || !reason || reason.length > 2000)
    throw new ActivityAppealError('signal-appeal-invalid', 400);
  const timeout = withTimeoutSignal(60_000, signal);
  try {
    const result = await safeFetch<unknown>('/api/signals/appeals', {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        submissionId: input.submissionId,
        decisionId: input.decisionId,
        reason,
      }),
      signal: timeout.signal,
    });
    throwIfAborted(signal);
    if (!result.ok) {
      if (result.status === 401) throw new ActivityAppealError('unauthorized', 401);
      const code =
        record(result.data) && record(result.data.error)
          ? result.data.error.message
          : null;
      throw new ActivityAppealError(
        typeof code === 'string' && errorCodes.has(code) ? code : 'signal-appeal-failed',
        result.status,
      );
    }
    const receipt = result.data;
    if (
      !record(receipt) ||
      !id(receipt.id) ||
      typeof receipt.status !== 'string' ||
      !statuses.has(receipt.status) ||
      typeof receipt.createdAt !== 'string' ||
      !Number.isFinite(Date.parse(receipt.createdAt))
    )
      throw new ActivityAppealError('signal-appeal-failed');
    return {
      id: receipt.id,
      status: receipt.status as ActivityAppealReceipt['status'],
      createdAt: receipt.createdAt,
    };
  } finally {
    timeout.cancel();
  }
}
