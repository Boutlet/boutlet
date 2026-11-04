import type { SafeNotification } from '~/common/types/data.types';
import { formatLeaderboardAmount } from '~/lib/leaderboard/queries';

import type { NotificationDictionary } from './notifications.types';

export const ACTIVITY_NOTIFICATION_KINDS = [
  'SUBMISSION_RESULT_PUBLISHED',
  'REWARD_FINALIZED',
] as const;
export const DOMAIN_NOTIFICATION_TEMPLATES = {
  'bout.published': 'boutPublished',
  'bounty.opened': 'bountyOpened',
  'bounty.submissions.closed': 'bountySubmissionsClosed',
  'submission.result.published': 'submissionResultPublished',
  'reward.finalized': 'rewardFinalized',
} as const;
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const id = (value: unknown) =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value) ? value : null;
const text = (value: unknown) => (typeof value === 'string' ? value.slice(0, 500) : '');

/** Domain notices use explicit identifiers, never actor-generated URLs or markup.
 * Amounts remain integer strings until the shared exact-decimal formatter. */
export function domainNotificationPresentation(
  notification: SafeNotification,
  t: NotificationDictionary,
  language: string,
) {
  const key = notification.templateKey;
  if (!key || !Object.hasOwn(DOMAIN_NOTIFICATION_TEMPLATES, key)) return null;
  const data = record(notification.templateData);
  const post = record(notification.post ?? data.post);
  const result = key === 'submission.result.published';
  const reward = key === 'reward.finalized';
  const submissionId = id(data.submissionId);
  const rewardId = id(data.rewardId);
  const postId = id(post.id);
  const decision = record(data.decision);
  const amount = record(data.reward);
  const localized = record(record(post.i18n).title)[language.toLowerCase().split('-')[0]];
  const deadline =
    typeof decision.appealDeadlineAt === 'string' &&
    Number.isFinite(Date.parse(decision.appealDeadlineAt))
      ? decision.appealDeadlineAt
      : null;
  const validAmount =
    typeof amount.amountUnits === 'string' &&
    /^\d{1,78}$/.test(amount.amountUnits) &&
    Number.isInteger(amount.unitDecimals) &&
    Number(amount.unitDecimals) >= 0 &&
    Number(amount.unitDecimals) <= 18 &&
    typeof amount.unitSymbol === 'string' &&
    /^[A-Za-z0-9._-]{1,20}$/.test(amount.unitSymbol);
  const verdict = text(decision.verdict);
  return {
    sentence:
      t.templates[
        DOMAIN_NOTIFICATION_TEMPLATES[key as keyof typeof DOMAIN_NOTIFICATION_TEMPLATES]
      ],
    icon: result
      ? ('result' as const)
      : reward
        ? ('reward' as const)
        : ('recruitment' as const),
    name: t.domain.system,
    href: result
      ? submissionId
        ? `/activity?submissionId=${encodeURIComponent(submissionId)}`
        : '/activity?status=results'
      : reward
        ? rewardId
          ? `/activity?rewardId=${encodeURIComponent(rewardId)}`
          : '/activity?tab=rewards'
        : postId
          ? `/posts/${encodeURIComponent(postId)}`
          : undefined,
    preview:
      text(localized) ||
      text(post.title) ||
      text(post.preview) ||
      text(post.previewText) ||
      text(notification.preview),
    verdict:
      result && Object.hasOwn(t.domain.verdicts, verdict)
        ? t.domain.verdicts[verdict as keyof typeof t.domain.verdicts]
        : null,
    amount:
      validAmount && (result || reward)
        ? `${formatLeaderboardAmount(amount.amountUnits as string, amount.unitDecimals as number, language)} ${amount.unitSymbol}`
        : null,
    amountLabel: result ? t.domain.provisionalReward : t.domain.confirmedReward,
    deadlineAt: result ? deadline : null,
  };
}
