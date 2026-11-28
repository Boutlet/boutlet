export const NOTIFICATION_TEMPLATE_KEYS = {
  BOUT_PUBLISHED: 'bout.published',
  BOUNTY_OPENED: 'bounty.opened',
  BOUNTY_SUBMISSIONS_CLOSED: 'bounty.submissions.closed',
  SUBMISSION_RESULT_PUBLISHED: 'submission.result.published',
  REWARD_FINALIZED: 'reward.finalized',
  CHANNEL_CREATED: 'channel.created',
  CHANNEL_JOIN_REQUESTED: 'channel.join.requested',
  CHANNEL_REQUEST_APPROVED: 'channel.request.approved',
  POST_MENTION: 'post.mention',
  POST_COMMENTED: 'post.commented',
  COMMENT_REPLIED: 'comment.replied',
  COMMENT_MENTION: 'comment.mention',
} as const;

export type NotificationTemplateKey =
  (typeof NOTIFICATION_TEMPLATE_KEYS)[keyof typeof NOTIFICATION_TEMPLATE_KEYS];
