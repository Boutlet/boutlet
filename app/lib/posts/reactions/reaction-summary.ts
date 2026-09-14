import type { ReactionKind } from '@prisma/client';

import { isReactionKind, REACTION_KINDS } from './reaction-meta';

export type ReactionSummary = {
  total: number;
  byKind: Partial<Record<ReactionKind, number>>;
  myKinds: ReactionKind[];
};

type ReactionPost = {
  reactionSummary?: ReactionSummary;
  reactions?: readonly { kind: ReactionKind; userId?: string }[] | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Reject malformed or internally inconsistent API state before it enters the cache. */
export function isReactionSummary(value: unknown): value is ReactionSummary {
  if (
    !isRecord(value) ||
    !Number.isSafeInteger(value.total) ||
    (value.total as number) < 0 ||
    !isRecord(value.byKind) ||
    !Array.isArray(value.myKinds)
  ) {
    return false;
  }
  let total = 0;
  for (const [kind, count] of Object.entries(value.byKind)) {
    if (!isReactionKind(kind) || !Number.isSafeInteger(count) || (count as number) < 0)
      return false;
    total += count as number;
  }
  if (!Number.isSafeInteger(total) || total !== value.total) return false;
  const seen = new Set<ReactionKind>();
  for (const kind of value.myKinds) {
    if (!isReactionKind(kind) || seen.has(kind) || !(Number(value.byKind[kind]) > 0))
      return false;
    seen.add(kind);
  }
  return true;
}

/** Older post responses supplied all reactor rows; keep that format readable. */
export function getPostReactionSummary(
  post: ReactionPost,
  viewerId?: string | null,
): ReactionSummary {
  if (isReactionSummary(post.reactionSummary)) return post.reactionSummary;
  const byKind: ReactionSummary['byKind'] = {};
  const selected = new Set<ReactionKind>();
  let total = 0;
  for (const { kind, userId } of post.reactions ?? []) {
    if (!isReactionKind(kind)) continue;
    byKind[kind] = (byKind[kind] ?? 0) + 1;
    total += 1;
    if (viewerId && userId === viewerId) selected.add(kind);
  }
  return { total, byKind, myKinds: REACTION_KINDS.filter((kind) => selected.has(kind)) };
}

/** Apply an explicit desired state; retries or repeated selections do not increment twice. */
export function applyReactionSelection(
  summary: ReactionSummary,
  kind: ReactionKind,
  selected: boolean,
): ReactionSummary {
  if (!isReactionKind(kind) || summary.myKinds.includes(kind) === selected)
    return summary;
  const byKind = { ...summary.byKind };
  const count = byKind[kind] ?? 0;
  const delta = selected ? 1 : count > 0 ? -1 : 0;
  const nextCount = count + delta;
  if (nextCount > 0) byKind[kind] = nextCount;
  else delete byKind[kind];
  const myKinds = new Set(summary.myKinds);
  if (selected) myKinds.add(kind);
  else myKinds.delete(kind);
  return {
    total: Math.max(0, summary.total + delta),
    byKind,
    myKinds: REACTION_KINDS.filter((entry) => myKinds.has(entry)),
  };
}
