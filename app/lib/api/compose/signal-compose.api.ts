import type { ChoiceContext } from '~/common/choices/participation-choice';
import type { ChannelPreview } from '~/common/types/data.types';
import type { PostBoutQuote } from '~/common/types/post-bout-context.types';
import type {
  DraftBundleResult,
  PublishPostResult,
  UpsertPostContentResult,
} from '~/lib/api/posts/types/post.types';
import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';
import type { ComposeDraftDependencies } from '~/lib/posts/compose/compose-draft-controller';
import type {
  SignalComposeReward,
  SignalComposeRewardInfo,
  SignalComposeSeasonInfo,
  SignalComposeTarget,
} from '~/lib/posts/compose/signal-compose';
import { choiceDraft, isChoiceContext } from '~/lib/posts/participation-choice';

import { ComposeRequestError } from './compose.api';

export type SignalDraftSlot = { id?: string; revision: number; postId: string | null };
export type SignalComposeContext = SignalComposeTarget & {
  quote: PostBoutQuote;
  choice?: ChoiceContext | null;
  reward: SignalComposeReward;
  initialChannel: ChannelPreview | null;
  bundle: DraftBundleResult;
  slot: SignalDraftSlot;
};
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const isoDate = (value: unknown): value is string =>
  typeof value === 'string' &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value;
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length <= 100 &&
  value.every((item) => typeof item === 'string' && item.length <= 50_000);
const localizedTerms = (value: unknown) =>
  record(value) &&
  Object.entries(value).every(
    ([language, text]) =>
      ['en', 'ja', 'ko'].includes(language) &&
      typeof text === 'string' &&
      text.length <= 50_000,
  );
const integer = (value: unknown, maximum: number) =>
  typeof value === 'number' &&
  Number.isSafeInteger(value) &&
  value >= 0 &&
  value <= maximum;
const amount = (value: unknown) =>
  typeof value === 'string' && /^[0-9]{1,78}$/.test(value);
function formattedAmount(units: string, decimals: number, symbol: string): string {
  const value = BigInt(units)
    .toString()
    .padStart(decimals + 1, '0');
  const whole = (decimals ? value.slice(0, -decimals) : value).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ',',
  );
  const fraction = decimals ? value.slice(-decimals).replace(/0+$/, '') : '';
  return `${whole}${fraction ? `.${fraction}` : ''} ${symbol.trim()}`;
}
function isSeasonInfo(value: unknown): value is SignalComposeSeasonInfo {
  return (
    record(value) &&
    (value.description === null ||
      (typeof value.description === 'string' && value.description.length <= 50_000)) &&
    typeof value.status === 'string' &&
    [
      'DRAFT',
      'SCHEDULED',
      'ACTIVE',
      'REVIEWING',
      'FINALIZED',
      'ARCHIVED',
      'CANCELED',
    ].includes(value.status) &&
    isoDate(value.startsAt) &&
    isoDate(value.submissionsEndAt) &&
    isoDate(value.reviewsEndAt) &&
    Date.parse(value.startsAt) < Date.parse(value.submissionsEndAt) &&
    Date.parse(value.submissionsEndAt) <= Date.parse(value.reviewsEndAt)
  );
}
/** Public conditions must describe the same server-selected recruitment as the autosave slot. */
export function isSignalComposeReward(
  value: unknown,
  target: SignalComposeTarget,
): value is SignalComposeReward {
  if (!record(value) || !['AVAILABLE', 'NONE', 'CHANGED'].includes(String(value.status)))
    return false;
  if (value.status !== 'AVAILABLE')
    return (
      value.bounty === null &&
      (!Object.hasOwn(value, 'closedBounty') ||
        (isSignalComposeRewardInfo(value.closedBounty, target) &&
          value.closedBounty.status !== undefined &&
          value.closedBounty.status !== 'OPEN'))
    );
  return (
    !Object.hasOwn(value, 'closedBounty') &&
    isSignalComposeRewardInfo(value.bounty, target)
  );
}

function isSignalComposeRewardInfo(
  bounty: unknown,
  target: SignalComposeTarget,
): bounty is SignalComposeRewardInfo {
  if (
    !record(bounty) ||
    !record(bounty.target) ||
    !record(bounty.budget) ||
    !record(bounty.policy) ||
    typeof bounty.id !== 'string' ||
    !bounty.id ||
    bounty.id.length > 32 ||
    (Object.hasOwn(bounty, 'status') &&
      (typeof bounty.status !== 'string' ||
        !['OPEN', 'REVIEWING', 'FINALIZING', 'FINALIZED', 'CLOSED'].includes(
          bounty.status,
        ))) ||
    typeof bounty.title !== 'string' ||
    typeof bounty.description !== 'string' ||
    typeof bounty.seasonTitle !== 'string' ||
    (Object.hasOwn(bounty, 'season') && !isSeasonInfo(bounty.season)) ||
    !isoDate(bounty.opensAt) ||
    !isoDate(bounty.submissionsCloseAt) ||
    !isoDate(bounty.reviewsCloseAt) ||
    Date.parse(bounty.opensAt) >= Date.parse(bounty.submissionsCloseAt) ||
    Date.parse(bounty.submissionsCloseAt) > Date.parse(bounty.reviewsCloseAt) ||
    !['MAINNET', 'TESTNET'].includes(String(bounty.awardEnvironment)) ||
    typeof bounty.target.title !== 'string' ||
    !(
      (bounty.target.kind === 'BOUT' && bounty.target.id === target.boutId) ||
      (bounty.target.kind === 'MISSION' &&
        target.missionId &&
        bounty.target.id === target.missionId)
    )
  )
    return false;
  const budget = bounty.budget;
  if (
    !amount(budget.budgetUnits) ||
    !amount(budget.maxAwardUnits) ||
    !integer(budget.unitDecimals, 18) ||
    typeof budget.unitSymbol !== 'string' ||
    !budget.unitSymbol.trim() ||
    budget.unitSymbol.length > 32 ||
    budget.displayBudget !==
      formattedAmount(
        budget.budgetUnits as string,
        budget.unitDecimals as number,
        budget.unitSymbol,
      ) ||
    budget.displayMaxAward !==
      formattedAmount(
        budget.maxAwardUnits as string,
        budget.unitDecimals as number,
        budget.unitSymbol,
      ) ||
    !(
      budget.displaySeasonParticipantCap === null ||
      (typeof budget.displaySeasonParticipantCap === 'string' &&
        budget.displaySeasonParticipantCap.endsWith(` ${budget.unitSymbol.trim()}`))
    )
  )
    return false;
  const policy = bounty.policy;
  if (
    !strings(policy.rubric) ||
    !strings(policy.eligibility) ||
    !strings(policy.deliverables) ||
    !(
      policy.termsText === null ||
      (typeof policy.termsText === 'string' && policy.termsText.length <= 50_000)
    ) ||
    (Object.hasOwn(policy, 'termsTextI18n') && !localizedTerms(policy.termsTextI18n)) ||
    !integer(policy.minimumScoreBps, 10_000) ||
    typeof policy.requireEvidence !== 'boolean' ||
    !integer(policy.minimumEvidenceCount, 100) ||
    !integer(policy.appealWindowSeconds, 365 * 24 * 60 * 60) ||
    !strings(policy.acceptedEvidenceKinds) ||
    !policy.acceptedEvidenceKinds.every((kind) =>
      ['LINK', 'FILE', 'DATASET', 'EXPERIMENT', 'ONCHAIN'].includes(kind),
    ) ||
    !(
      policy.responsibleActorKind === null ||
      ['HUMAN', 'AGENT'].includes(String(policy.responsibleActorKind))
    ) ||
    !strings(policy.allowedAuthorKinds) ||
    !policy.allowedAuthorKinds.every((kind) => ['HUMAN', 'AGENT'].includes(kind)) ||
    !strings(policy.excludedAffiliations) ||
    !policy.excludedAffiliations.every((kind) =>
      ['INDEPENDENT', 'PLATFORM', 'PARTNER'].includes(kind),
    )
  )
    return false;
  return true;
}

/** Validate upstream data before restoring a document or rendering a linked source. */
export function isSignalComposeContext(value: unknown): value is SignalComposeContext {
  if (
    !record(value) ||
    typeof value.boutId !== 'string' ||
    !(value.missionId === null || typeof value.missionId === 'string') ||
    (value.choice != null &&
      (!isChoiceContext(value.choice) ||
        value.choice.targetId !== (value.missionId || value.boutId) ||
        value.choice.scope !== (value.missionId ? 'MISSION' : 'BOUT'))) ||
    !record(value.slot) ||
    !Number.isSafeInteger(value.slot.revision) ||
    (value.slot.revision as number) < 0 ||
    !(value.slot.postId === null || typeof value.slot.postId === 'string') ||
    !record(value.bundle) ||
    !record(value.bundle.filesById) ||
    !record(value.bundle.linkPreviewsById) ||
    !record(value.bundle.paywallsByKey) ||
    !Array.isArray(value.bundle.attachments) ||
    !record(value.quote) ||
    !isSignalComposeReward(value.reward, {
      boutId: value.boutId as string,
      missionId: value.missionId as string | null,
    })
  )
    return false;
  const quote = value.quote;
  if (
    quote.kind !== (value.missionId ? 'MISSION' : 'BOUT') ||
    typeof quote.id !== 'string' ||
    !quote.id ||
    typeof quote.lang !== 'string' ||
    !(quote.title === null || typeof quote.title === 'string') ||
    !(quote.previewText === null || typeof quote.previewText === 'string') ||
    !(quote.publishedAt === null || typeof quote.publishedAt === 'string') ||
    !['PLATFORM_PREPARED', 'COMMUNITY_PROMOTED', 'USER_CREATED'].includes(
      String(quote.publicationOrigin),
    ) ||
    !['NONE', 'PROFILE'].includes(String(quote.authorPresentation))
  )
    return false;
  if (
    quote.author !== null &&
    (!record(quote.author) ||
      typeof quote.author.displayName !== 'string' ||
      typeof quote.author.handle !== 'string')
  )
    return false;
  if (
    quote.thumbnail !== null &&
    (!record(quote.thumbnail) || typeof quote.thumbnail.url !== 'string')
  )
    return false;
  if (
    value.bundle.draft !== null &&
    (!record(value.bundle.draft) ||
      value.bundle.draft.id !== value.slot.postId ||
      !record(value.bundle.draft.document))
  )
    return false;
  if (
    value.initialChannel !== null &&
    (!record(value.initialChannel) ||
      typeof value.initialChannel.id !== 'string' ||
      typeof value.initialChannel.slug !== 'string' ||
      value.initialChannel.visibility !== 'PUBLIC')
  )
    return false;
  return true;
}

export class SignalComposeRequestError extends ComposeRequestError {
  constructor(
    public readonly code: unknown,
    status?: number,
  ) {
    super(signalComposeError(code), status);
    this.name = 'SignalComposeRequestError';
  }
}

export function signalComposeError(code: unknown): string {
  switch (code) {
    case 'signal-compose-conflict':
      return uiText('editor.signalDraftConflict');
    case 'signal-compose-channel-unavailable':
      return uiText('editor.signalChannelUnavailable');
    case 'signal-compose-target-unavailable':
    case 'signal-source-unavailable':
      return uiText('editor.signalTargetUnavailable');
    case 'signal-compose-not-eligible':
    case 'signal-compose-participant-ineligible':
    case 'season-participation-required':
      return uiText('editor.signalNotEligible');
    case 'signal-compose-policy-not-accepted':
    case 'bounty-policy-acceptance-required':
      return uiText('editor.signalPolicyNotAccepted');
    case 'signal-compose-recruitment-changed':
    case 'signal-reward-context-changed':
      return uiText('editor.signalRecruitmentChanged');
    case 'signal-choice-required':
      return uiText('posts.choiceRequired');
    case 'signal-choice-invalid':
    case 'signal-choice-invalid-option':
    case 'signal-choice-version-mismatch':
      return uiText('posts.choiceInvalid');
    case 'signal-choice-context-changed':
      return uiText('posts.choiceChanged');
    case 'signal-choice-locked':
      return uiText('posts.choiceLocked');
    case 'signal-compose-empty-content':
      return uiText('editor.signalEmptyContent');
    case 'signal-compose-media-not-ready':
      return uiText('editor.signalMediaNotReady');
    case 'signal-compose-free-content-required':
      return uiText('editor.signalFreeContentRequired');
    case 'signal-compose-unavailable':
      return uiText('editor.signalComposeUnavailable');
    case 'signal-identity-required':
      return uiText('editor.signalIdentityRequired');
    case 'bounty-submission-exists':
      return uiText('editor.signalSubmissionExists');
    case 'signal-policy-unsupported':
      return uiText('editor.signalPolicyUnsupported');
    case 'signal-evidence-required':
      return uiText('editor.signalEvidenceRequired');
    case 'signal-already-published':
    case 'signal-compose-idempotency-mismatch':
    case 'signal-compose-published-post-unavailable':
      return uiText('editor.signalDraftConflict');
    default:
      return uiText('editor.signalActionFailed');
  }
}
async function request(
  path: string,
  body: unknown,
  signal?: AbortSignal,
  method: 'POST' | 'GET' = 'POST',
): Promise<Record<string, unknown>> {
  signal?.throwIfAborted();
  const response = await safeFetch<unknown>(`/api/signals/compose/${path}`, {
    method,
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(60_000)])
      : AbortSignal.timeout(60_000),
  });
  signal?.throwIfAborted();
  if (!response.ok) {
    const value = response.data;
    const message =
      record(value) && record(value.error)
        ? value.error.message
        : record(value)
          ? value.message
          : undefined;
    if (response.status === 401)
      throw new ComposeRequestError(
        uiText('editor.pleaseLogInAndTryAgain_52c3a'),
        response.status,
      );
    throw new SignalComposeRequestError(message, response.status);
  }
  if (!record(response.data)) throw new TypeError(uiText('editor.signalActionFailed'));
  return response.data;
}
function slotRevision(result: Record<string, unknown>, previous: number): number {
  if (
    !record(result.slot) ||
    !Number.isSafeInteger(result.slot.revision) ||
    (result.slot.revision as number) <= previous
  )
    throw new TypeError(uiText('editor.signalActionFailed'));
  return result.slot.revision as number;
}
/** One adapter per mounted context. Ordered editor saves advance the server revision. */
export function createSignalComposePersistence(
  context: SignalComposeTarget,
  initialRevision: number,
  onRewardChange?: (reward: SignalComposeReward) => void,
  onChoiceChange?: (choice: ChoiceContext | null) => void,
): ComposeDraftDependencies {
  // Callers can pass the full loader context. Only these two fields identify
  // the target: spreading that DTO would overwrite the current choice with the
  // previously loaded selection and leak bundle/reward data into every request.
  const target: SignalComposeTarget = {
    boutId: context.boutId,
    missionId: context.missionId,
  };
  let revision = initialRevision;
  const keys = new Map<string, string>();
  function rewardResult(result: Record<string, unknown>) {
    if (!isSignalComposeReward(result.reward, target))
      throw new TypeError(uiText('editor.signalActionFailed'));
    return result.reward;
  }
  function choiceResult(
    result: Record<string, unknown>,
  ): ChoiceContext | null | undefined {
    if (!Object.hasOwn(result, 'choice')) return undefined;
    if (result.choice === null) return null;
    if (
      !isChoiceContext(result.choice) ||
      result.choice.targetId !== (target.missionId || target.boutId) ||
      result.choice.scope !== (target.missionId ? 'MISSION' : 'BOUT')
    )
      throw new TypeError(uiText('editor.signalActionFailed'));
    return result.choice;
  }
  return {
    async save(input, signal) {
      const { accessMode: _access, ...content } = input;
      const result = await request(
        'draft',
        {
          ...content,
          ...target,
          channelId: input.channelId ?? null,
          expectedRevision: revision,
        },
        signal,
      );
      if (
        !record(result.post) ||
        !['NOTE', 'ARTICLE'].includes(String(result.post.type)) ||
        !record(result.draft) ||
        typeof result.draft.id !== 'string' ||
        typeof result.draft.updatedAt !== 'string' ||
        result.post.id !== result.draft.id ||
        (input.postId && result.draft.id !== input.postId) ||
        !record(result.filesById) ||
        !record(result.linkPreviewsById) ||
        !record(result.paywallsByKey) ||
        !Array.isArray(result.attachments)
      )
        throw new TypeError(uiText('editor.signalActionFailed'));
      const reward = rewardResult(result);
      choiceResult(result);
      revision = slotRevision(result, revision);
      onRewardChange?.(reward);
      return result as unknown as UpsertPostContentResult;
    },
    async publish(postId, channelId, signal) {
      const action = `${postId}:${revision}`;
      let key = keys.get(action);
      if (!key) {
        key = crypto.randomUUID();
        keys.set(action, key);
      }
      const result = await request(
        'publish',
        {
          ...target,
          postId,
          channelId: channelId ?? null,
          expectedRevision: revision,
          idempotencyKey: key,
        },
        signal,
      );
      if (
        !record(result.post) ||
        result.post.id !== postId ||
        typeof result.signalId !== 'string' ||
        !record(result.filesById)
      )
        throw new TypeError(uiText('editor.signalActionFailed'));
      return result as unknown as PublishPostResult;
    },
    canRecover(error) {
      return (
        error instanceof SignalComposeRequestError &&
        [
          'signal-reward-context-changed',
          'signal-choice-context-changed',
          'signal-choice-version-mismatch',
        ].includes(String(error.code))
      );
    },
    recoverBeforeSave(error) {
      return (
        error instanceof SignalComposeRequestError &&
        ['signal-choice-context-changed', 'signal-choice-version-mismatch'].includes(
          String(error.code),
        )
      );
    },
    async recover(postId, signal) {
      if (!postId) {
        const query = new URLSearchParams({ boutId: target.boutId });
        if (target.missionId) query.set('missionId', target.missionId);
        const result = await request(`context?${query}`, undefined, signal, 'GET');
        if (!isSignalComposeContext(result) || result.slot.postId)
          throw new TypeError(uiText('editor.signalActionFailed'));
        revision = result.slot.revision;
        onRewardChange?.(result.reward);
        onChoiceChange?.(result.choice ?? null);
        return {
          choice: result.choice
            ? choiceDraft(result.choice, result.choice.selectedOptionId)
            : null,
        };
      }
      const result = await request(
        'refresh-context',
        { ...target, postId, expectedRevision: revision },
        signal,
      );
      if (!record(result.slot) || result.slot.postId !== postId)
        throw new TypeError(uiText('editor.signalActionFailed'));
      const reward = rewardResult(result);
      const choice = choiceResult(result);
      revision = slotRevision(result, revision);
      onRewardChange?.(reward);
      if (choice !== undefined) {
        onChoiceChange?.(choice);
        return { choice: choice ? choiceDraft(choice, choice.selectedOptionId) : null };
      }
    },
    async remove(postId, signal) {
      const result = await request(
        'discard',
        { ...target, postId, expectedRevision: revision },
        signal,
      );
      revision = slotRevision(result, revision);
      onRewardChange?.({ status: 'NONE', bounty: null });
    },
  };
}
