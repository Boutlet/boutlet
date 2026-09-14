import type { ReactionKind } from '@prisma/client';

/** Stable picker and tie-break order shared by every post reaction presentation. */
export const REACTION_META = {
  LIKE: { emoji: '👍', label: '마음에 들어요' },
  LOVE: { emoji: '❤️', label: '좋아요' },
  LAUGH: { emoji: '😂', label: '웃겨요' },
  WOW: { emoji: '😮', label: '놀라워요' },
  SAD: { emoji: '😢', label: '슬퍼요' },
  PARTY: { emoji: '🥳', label: '축하해요' },
  ANGRY: { emoji: '😡', label: '화나요' },
  FIRE: { emoji: '🔥', label: '핫해요' },
  EYES: { emoji: '👀', label: '관심 있어요' },
  CHECKED: { emoji: '☑️', label: '확인했어요' },
  ROCKET: { emoji: '🚀', label: '응원해요' },
  CLAP: { emoji: '👏', label: '멋져요' },
  THANKS: { emoji: '🙏', label: '감사해요' },
  INSIGHTFUL: { emoji: '💡', label: '유익해요' },
  THINKING: { emoji: '🤔', label: '생각해볼게요' },
  CONFUSED: { emoji: '😕', label: '이해가 어려워요' },
} as const satisfies Record<ReactionKind, { emoji: string; label: string }>;

export const REACTION_KINDS: readonly ReactionKind[] = Object.freeze(
  Object.keys(REACTION_META) as ReactionKind[],
);

export function isReactionKind(value: unknown): value is ReactionKind {
  return typeof value === 'string' && Object.hasOwn(REACTION_META, value);
}
