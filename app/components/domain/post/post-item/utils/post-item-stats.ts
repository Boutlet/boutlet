import type { ReactionKind } from '@prisma/client';

import { REACTION_KINDS, REACTION_META } from '~/lib/posts/reactions/reaction-meta';
import type { ReactionSummary } from '~/lib/posts/reactions/reaction-summary';

export {
  formatCount as formatPostCount,
  normalizeCount as normalizePostCount,
} from '~/lib/numbers/format-count';

const MAX_TOP_REACTIONS = 2;

/** Summaries and legacy rows share a stable tie order, independent of API row order. */
export function getTopPostReactions(
  reactions: ReactionSummary | readonly { kind: ReactionKind }[] | null | undefined,
) {
  const counts = new Map<ReactionKind, number>();
  if (reactions && 'byKind' in reactions) {
    for (const kind of REACTION_KINDS) {
      const count = reactions.byKind[kind];
      if (Number.isSafeInteger(count) && count > 0) counts.set(kind, count);
    }
  } else {
    for (const { kind } of (reactions ?? []) as readonly { kind: ReactionKind }[]) {
      if (Object.hasOwn(REACTION_META, kind)) {
        counts.set(kind, (counts.get(kind) ?? 0) + 1);
      }
    }
  }
  return REACTION_KINDS.map((kind, order) => ({
    kind,
    ...REACTION_META[kind],
    count: counts.get(kind) ?? 0,
    order,
  }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count || a.order - b.order)
    .slice(0, MAX_TOP_REACTIONS);
}
