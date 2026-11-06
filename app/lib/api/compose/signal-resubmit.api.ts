import type {
  ChoiceContext,
  ChoiceDraftContext,
} from '~/common/choices/participation-choice';
import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';
import { isChoiceContext } from '~/lib/posts/participation-choice';

import { ComposeRequestError } from './compose.api';
import { signalComposeError } from './signal-compose.api';

export interface SignalResubmitContext {
  choice?: ChoiceContext | null;
  postId: string;
  signalId: string | null;
  submissionId: string | null;
  bountyId: string | null;
  latestVersion: number | null;
  latestSubmissionVersionId: string | null;
  submissionsCloseAt: string | null;
  sourcePostUpdatedAt: string;
  canResubmit: boolean;
  unavailableReason: string | null;
}
export interface SignalResubmitResult {
  postId: string;
  signalId: string;
  submissionId: string;
  submissionVersionId: string;
  revisionId: string;
  version: number;
  unchanged: boolean;
}
export class SignalResubmitRequestError extends ComposeRequestError {
  constructor(
    public readonly code: string,
    status?: number,
  ) {
    super(signalResubmitError(code), status);
    this.name = 'SignalResubmitRequestError';
  }
}
export function signalResubmitError(code: string) {
  switch (code) {
    case 'signal-resubmit-conflict':
    case 'signal-resubmit-idempotency-conflict':
      return uiText('editor.signalResubmitConflict');
    case 'signal-resubmit-closed':
      return uiText('editor.signalResubmitClosed');
    case 'signal-resubmit-no-submission':
    case 'signal-resubmit-ambiguous':
    case 'signal-resubmit-unavailable':
      return uiText('editor.signalResubmitUnavailable');
    case 'signal-resubmit-invalid':
      return uiText('editor.signalResubmitFailed');
    default:
      return signalComposeError(code);
  }
}
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const date = (value: unknown) =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));
const nullableId = (value: unknown) => value === null || typeof value === 'string';
async function request(path: string, body?: unknown, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const result = await safeFetch<unknown>(`/api/signals/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'include',
    cache: 'no-store',
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(60_000)])
      : AbortSignal.timeout(60_000),
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  signal?.throwIfAborted();
  if (!result.ok) {
    if (result.status === 401)
      throw new ComposeRequestError(uiText('editor.pleaseLogInAndTryAgain_52c3a'), 401);
    const code =
      record(result.data) && record(result.data.error)
        ? result.data.error.message
        : undefined;
    throw new SignalResubmitRequestError(
      typeof code === 'string' ? code : 'signal-resubmit-invalid',
      result.status,
    );
  }
  if (!record(result.data)) throw new TypeError(uiText('editor.signalResubmitFailed'));
  return result.data;
}
export async function getSignalResubmitContext(
  postId: string,
  signal?: AbortSignal,
): Promise<SignalResubmitContext> {
  const result = await request(
    `resubmit-context?${new URLSearchParams({ postId })}`,
    undefined,
    signal,
  );
  if (
    result.postId !== postId ||
    ![
      'signalId',
      'submissionId',
      'bountyId',
      'latestSubmissionVersionId',
      'unavailableReason',
    ].every((key) => nullableId(result[key])) ||
    !(
      result.latestVersion === null ||
      (Number.isSafeInteger(result.latestVersion) && Number(result.latestVersion) >= 1)
    ) ||
    !(result.submissionsCloseAt === null || date(result.submissionsCloseAt)) ||
    !date(result.sourcePostUpdatedAt) ||
    typeof result.canResubmit !== 'boolean' ||
    (result.choice != null && !isChoiceContext(result.choice)) ||
    (result.canResubmit &&
      (!result.submissionId || !result.latestVersion || !result.signalId))
  )
    throw new TypeError(uiText('editor.signalResubmitFailed'));
  return result as unknown as SignalResubmitContext;
}

/** Preserve the same command on an uncertain response; a later edit uses a new key. */
export function createSignalResubmitAction(postId: string, expectedVersion: number) {
  const keys = new Map<string, string>();
  return async (
    saved: { postId: string; updatedAt: string; choice?: ChoiceDraftContext | null },
    signal?: AbortSignal,
  ): Promise<SignalResubmitResult> => {
    if (saved.postId !== postId || !date(saved.updatedAt))
      throw new TypeError(uiText('editor.signalResubmitFailed'));
    const fingerprint = `${expectedVersion}:${saved.updatedAt}:${JSON.stringify(saved.choice ?? null)}`;
    let idempotencyKey = keys.get(fingerprint);
    if (!idempotencyKey) {
      idempotencyKey = crypto.randomUUID();
      keys.set(fingerprint, idempotencyKey);
    }
    const result = await request(
      'resubmit',
      {
        postId,
        expectedVersion,
        expectedPostUpdatedAt: saved.updatedAt,
        idempotencyKey,
        ...(saved.choice !== undefined ? { choice: saved.choice } : {}),
      },
      signal,
    );
    if (
      result.postId !== postId ||
      !['signalId', 'submissionId', 'submissionVersionId', 'revisionId'].every(
        (key) => typeof result[key] === 'string' && !!result[key],
      ) ||
      typeof result.unchanged !== 'boolean' ||
      result.version !== expectedVersion + (result.unchanged ? 0 : 1)
    )
      throw new TypeError(uiText('editor.signalResubmitFailed'));
    return result as unknown as SignalResubmitResult;
  };
}
