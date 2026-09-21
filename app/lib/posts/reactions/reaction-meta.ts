import type { ReactionKind } from '@prisma/client';

/** Stable picker and tie-break order shared by every post reaction presentation. */
export const REACTION_META = {
  LIKE: { emoji: '👍', label: 'posts.like_9b731' },
  LOVE: { emoji: '❤️', label: 'posts.love_224a2' },
  LAUGH: { emoji: '😂', label: 'posts.laugh_0ec94' },
  WOW: { emoji: '😮', label: 'posts.wow_224d8' },
  SAD: { emoji: '😢', label: 'posts.sad_de9c5' },
  PARTY: { emoji: '🥳', label: 'posts.celebrate_0c52c' },
  ANGRY: { emoji: '😡', label: 'posts.angry_5dd3c' },
  FIRE: { emoji: '🔥', label: 'posts.fire_0141c' },
  EYES: { emoji: '👀', label: 'posts.interested_670ae' },
  CHECKED: { emoji: '☑️', label: 'posts.noted_f2c15' },
  ROCKET: { emoji: '🚀', label: 'posts.cheeringYouOn_c05ef' },
  CLAP: { emoji: '👏', label: 'posts.bravo_b4edc' },
  THANKS: { emoji: '🙏', label: 'posts.thankYou_ca122' },
  INSIGHTFUL: { emoji: '💡', label: 'posts.insightful_0d9ea' },
  THINKING: { emoji: '🤔', label: 'posts.thinking_33e2e' },
  CONFUSED: { emoji: '😕', label: 'posts.confused_00460' },
} as const satisfies Record<ReactionKind, { emoji: string; label: string }>;

export const REACTION_KINDS: readonly ReactionKind[] = Object.freeze(
  Object.keys(REACTION_META) as ReactionKind[],
);

export function isReactionKind(value: unknown): value is ReactionKind {
  return typeof value === 'string' && Object.hasOwn(REACTION_META, value);
}
