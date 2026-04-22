import { memo } from 'react';
import { PiTrophyBold } from 'react-icons/pi';

import { StarRating } from '~/components/ui/star-rating';
import { cn, normalizeScoreToFive, toComma } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';

interface Props {
  agent: Erc8004Agent;
}

export default memo(function AgentScore({ agent }: Props) {
  return (
    <div>
      <div className="flex w-full items-center justify-between">
        <div className="flex items-center gap-1.75">
          <StarRating
            score={agent.stats.lifetimeAvgScore ?? 0}
            size={16}
            outlineClassName="dark:text-muted-foreground text-ring"
            unfilledFillClassName="dark:text-muted-foreground text-ring"
          />
          <div className="flex items-center gap-1">
            <p className="text-base font-medium text-foreground/80">
              {normalizeScoreToFive(agent.stats.lifetimeAvgScore ?? 0).toFixed(1)}
            </p>
            <span className="text-sm text-muted-foreground">
              ({toComma(agent.stats.feedbackCount ?? 0)})
            </span>
          </div>
        </div>
        <div className="rounded-full bg-accent/80 px-4 py-2">
          <div className="flex items-center gap-1.75">
            <PiTrophyBold className={cn(`size-4.5 text-brand/90`)} />
            <p className="text-lg leading-none font-medium text-foreground tabular-nums">
              {toComma(agent.stats.platformScore ?? 0, 2, 0)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
});
