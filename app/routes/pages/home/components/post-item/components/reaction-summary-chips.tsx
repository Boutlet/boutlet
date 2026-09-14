import type { ReactionKind } from '@prisma/client';
import { CheckIcon } from 'lucide-react';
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
      className="max-h-28 min-h-12 overflow-y-auto overscroll-contain"
    >
      {order.length ? (
        <div className="flex flex-wrap gap-2 pb-1">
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
                className="h-10 gap-1.5 rounded-xl px-2.5 text-xs font-normal tabular-nums"
              >
                <span aria-hidden="true" className="text-xl leading-none">
                  {emoji}
                </span>
                <AnimatedCount
                  value={count}
                  formatValue={formatExact}
                  aria-hidden="true"
                />
                {pressed && <CheckIcon aria-hidden="true" className="size-3!" />}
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
