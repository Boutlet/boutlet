import type { ReactionKind } from '@prisma/client';

const MAX_TOP_REACTIONS = 2;

const REACTION_META = {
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
} as const satisfies Record<ReactionKind, { emoji: string; label: string }>;

const REACTION_ORDER = Object.keys(REACTION_META) as ReactionKind[];
const compactCount = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function normalizePostCount(count: number | null | undefined) {
  return Number.isFinite(count) && count! > 0 ? Math.floor(count!) : 0;
}

export function formatPostCount(count: number | null | undefined) {
  return compactCount.format(normalizePostCount(count)).toLowerCase();
}

/** Count all supplied reactions; use a fixed tie order, independent of API row order. */
export function getTopPostReactions(
  reactions: readonly { kind: ReactionKind }[] | null | undefined,
) {
  const counts = new Map<ReactionKind, number>();
  for (const { kind } of reactions ?? []) {
    if (Object.hasOwn(REACTION_META, kind)) {
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
  }
  return REACTION_ORDER.map((kind, order) => ({
    kind,
    ...REACTION_META[kind],
    count: counts.get(kind) ?? 0,
    order,
  }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count || a.order - b.order)
    .slice(0, MAX_TOP_REACTIONS);
}
