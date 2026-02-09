import { PiTrophyBold } from 'react-icons/pi';

import { Language } from '~/common/config';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import NetworkIcon from '~/components/ui/network-icon';
import { useLanguage } from '~/hooks/use-language';
import { useTranslate } from '~/hooks/use-translate';
import { cn } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';

interface Props {
  agent: Erc8004Agent;
  onClick?: (agent: Erc8004Agent) => void;
  className?: string;
}

export default function Erc8004AgentItem({ agent, onClick, className }: Props) {
  const [language] = useLanguage();
  const [description] = useTranslate(
    agent.agentCache?.json?.description,
    language !== Language.EN && language,
  );

  return (
    <Button
      variant="outline"
      onClick={() => onClick?.(agent)}
      className={cn(
        'h-[152px] w-full flex-col items-start justify-start gap-0 rounded-xl shadow-sm shadow-border/70 dark:shadow-none',
        'group relative overflow-hidden rounded-xl bg-muted/40 p-3.5 @5xl:p-4 dark:bg-muted/20',
        'transform border border-transparent transition-[translate,border-color,background-color,box-shadow] duration-150 dark:border-border/60',
        'hover:-translate-y-1 hover:border-border hover:bg-muted/20 hover:shadow-lg dark:shadow-none dark:hover:border-ring/50 dark:hover:bg-background',
        className,
      )}
    >
      <div className="w-full">
        {/* 아바타, 이름, 평점 */}
        <div className="flex w-full items-start justify-between gap-1">
          {/* 아바타, 이름 */}
          <div className="flex max-w-3/4 shrink-1 items-center gap-2.5 overflow-hidden">
            <Avatar
              src={agent.agentCache?.json?.image}
              fallback={agent.agentCache?.json?.name?.substring(0, 2) || 'AI'}
              className="size-8 shrink-0"
            />
            <h3 className={cn('truncate text-sm font-medium tracking-tight')}>
              {agent.agentCache?.json?.name || agent.id}
            </h3>
          </div>
          {/* 평점 */}
          <div className="flex shrink-0 items-center gap-1.5">
            <PiTrophyBold className="size-4.5 text-foreground/60" />
            <p className="text-lg font-medium text-foreground/90">
              {agent.stats?.lifetimeAvgScore
                ? agent.stats.lifetimeAvgScore.toFixed(0)
                : 'N/A'}
            </p>
          </div>
        </div>
        {/* 설명 */}
        <div className="mt-3 w-full overflow-hidden text-left">
          <p className="line-clamp-2 max-h-14 text-left text-[13px] whitespace-normal text-foreground/70">
            {description}
          </p>
          {!description && (
            <p className="text-left text-[13px] text-foreground/50 italic">
              {agent.agentCache?.json
                ? 'No description available.'
                : 'No metadata available.'}
            </p>
          )}
        </div>
        {/* 태그 */}
        <div className="absolute bottom-3.75 mt-4 flex flex-wrap gap-1.5">
          <span className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/70">
            <NetworkIcon
              network={agent.network}
              className="-mt-0.5 mr-1 inline-block size-3"
            />
            <span className="tracking-tight">{agent.network.toUpperCase()}</span>
          </span>
          {agent.agentCache?.json?.x402Support && (
            <span className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/70">
              x402
            </span>
          )}
        </div>
      </div>
    </Button>
  );
}
