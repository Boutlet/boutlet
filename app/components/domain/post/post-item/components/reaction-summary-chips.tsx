import type { ReactionKind } from '@prisma/client';
import { useState } from 'react';

import { AnimatedCount } from '~/components/ui/animated/animated-count/animated-count';
import { Toggle } from '~/components/ui/primitives/toggle';
import { REACTION_KINDS, REACTION_META } from '~/lib/posts/reactions/reaction-meta';
import type { ReactionSummary } from '~/lib/posts/reactions/reaction-summary';

export function ReactionSummaryChips({
  summary,
  language,
  onToggle,
}: {
  summary: ReactionSummary;
  language: string;
  onToggle: (kind: ReactionKind) => void;
}) {
  // Capture order only on mount/open. A count change must not move the next target.
  const [initialOrder] = useState(() =>
    REACTION_KINDS.filter((kind) => (summary.byKind[kind] ?? 0) > 0).sort(
      (a, b) => (summary.byKind[b] ?? 0) - (summary.byKind[a] ?? 0),
    ),
  );
  const [addedOrder, setAddedOrder] = useState<ReactionKind[]>([]);
  const newKinds = REACTION_KINDS.filter(
    (kind) =>
      (summary.byKind[kind] ?? 0) > 0 &&
      !initialOrder.includes(kind) &&
      !addedOrder.includes(kind),
  );
  if (newKinds.length) setAddedOrder([...addedOrder, ...newKinds]);
  const order = [...initialOrder, ...addedOrder];
  const formatExact = (value: number) => value.toLocaleString(language);
  return (
    <div
      role="group"
      aria-label="반응별 집계"
      className="max-h-21 min-h-9 overflow-y-auto overscroll-contain"
    >
      {order.length ? (
        <div className="flex flex-wrap gap-1.5 pb-1">
          {order.map((kind) => {
            const { emoji, label } = REACTION_META[kind];
            const count = summary.byKind[kind] ?? 0;
            const pressed = summary.myKinds.includes(kind);
            return (
              <Toggle
                key={kind}
                appearance="outline"
                tone={pressed ? 'brand' : 'neutral'}
                pressed={pressed}
                onPressedChange={() => onToggle(kind)}
                aria-label={label}
                aria-description={`${formatExact(count)}개`}
                title={`${label} ${formatExact(count)}개`}
                className="h-7.5 min-w-0 gap-1 rounded-lg px-2 text-xs font-normal tabular-nums"
              >
                <span aria-hidden="true" className="text-[15px] leading-none">
                  {emoji}
                </span>
                <AnimatedCount
                  value={count}
                  formatValue={formatExact}
                  aria-hidden="true"
                />
              </Toggle>
            );
          })}
        </div>
      ) : (
        <p className="py-2 text-sm text-muted-foreground">첫 반응을 남겨보세요</p>
      )}
    </div>
  );
}
