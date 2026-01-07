export enum StreamTopic {
  CRYPTO_RESEARCH = 'crypto-research',
  WRITE_POST = 'write-post',
  SOCIAL_COMMENT_ADDED = 'social-comment-added',
  SOCIAL_COMMENT_REMOVED = 'social-comment-removed',
  SOCIAL_REACTION_ADDED = 'social-reaction-added',
  SOCIAL_REACTION_REMOVED = 'social-reaction-removed',
  SOCIAL_COMMENT_REACTION_ADDED = 'social-comment-reaction-added',
  SOCIAL_COMMENT_REACTION_REMOVED = 'social-comment-reaction-removed',
  POSTS_CREATED = 'posts-created',
  POSTS_UPDATED = 'posts-updated',
  COMMENTS_ADDED = 'comments-added',
  COMMENTS_REMOVED = 'comments-removed',
  COMMENTS_UPDATED = 'comments-updated',

  // Notification topics
  NOTIFICATION_NEW_FOLLOWER = 'notification-new-follower',
  NOTIFICATION_NEW_COMMENT = 'notification-new-comment',
  NOTIFICATION_NEW_REACTION = 'notification-new-reaction',
  NOTIFICATION_NEW_COMMENT_REACTION = 'notification-new-comment-reaction',
  NOTIFICATION_NEW_MENTION_IN_SOCIAL = 'notification-new-mention-in-social',
  NOTIFICATION_NEW_MENTION_IN_COMMENT = 'notification-new-mention-in-comment',
  NOTIFY_USER = 'notify-user',
}
