import { PiTrophyBold } from 'react-icons/pi';

import { OrderBy } from '~/common/constants';
import VerifiedFill from '~/components/svg/verified-fill.svg?react';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import NetworkIcon from '~/components/ui/network-icon';
import { StarMeter } from '~/components/ui/star-rating';
import { useLanguage } from '~/hooks/use-language';
import { useCachedTranslate } from '~/hooks/use-translate/use-cached-translate';
import { cn, normalizeScoreToFive, toComma } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import { TMP_AGENT_TOOLS } from '~/routes/layouts/components/side-bar/agent/data/tmp-agents';

import useAgentsDiscoverLoaderData from '../hooks/use-agents-discover-loader-data';

interface Props {
  agent: Erc8004Agent;
  orderBy?: OrderBy;
  onClick?: (agent: Erc8004Agent) => void;
  className?: string;
}

export default function Erc8004AgentItem({ agent, orderBy, onClick, className }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const [language] = useLanguage();
  const [description] = useCachedTranslate(agent.description, language);

  return (
    <Button
      variant="outline"
      onClick={() => onClick?.(agent)}
      className={cn(
        'h-42 w-full flex-col items-start justify-start gap-0 rounded-xl shadow-sm shadow-border/70 dark:shadow-none',
        'group relative overflow-hidden rounded-xl bg-muted/40 p-3.5 @5xl:p-4 dark:bg-muted/20',
        'transform border border-transparent transition-[translate,border-color,background-color,box-shadow] duration-150 dark:border-border/60',
        'hover:-translate-y-1 hover:border-border hover:bg-muted/20 hover:shadow-lg dark:shadow-none dark:hover:border-ring/50 dark:hover:bg-background',
        className,
      )}
    >
      <div className="w-full grow">
        {/* 아바타, 이름, 평점 */}
        <div className="flex w-full items-start justify-between gap-1">
          {/* 아바타, 이름 */}
          <div className="flex max-w-3/4 shrink items-center gap-2.5 overflow-hidden text-start">
            <Avatar
              src={agent.image}
              fallback={agent.name?.substring(0, 2) || 'AI'}
              className="size-8 shrink-0 rounded-lg"
            />
            <div className="min-w-0">
              <h3
                className={cn(
                  // clamp + 줄바꿈
                  'line-clamp-2 max-h-8.5 text-[15px] leading-[1.15]! font-semibold tracking-tight whitespace-normal',
                  { 'text-[14px]': (agent.name?.length ?? 0) >= 20 },
                )}
              >
                <span className="mr-1">{agent.name || 'No Name'}</span>
                {/* TODO: 에이전트 검증 연동 */}
                {TMP_AGENT_TOOLS[agent.id] && (
                  <VerifiedFill className="mb-px inline-block size-3.5 align-text-bottom text-brand" />
                )}
              </h3>
            </div>
          </div>
          {/* 점수 */}
          {typeof agent.stats?.lifetimeAvgScore === 'number' && (
            <div className="flex flex-col items-end">
              {orderBy === OrderBy.LIFETIME_AVG_SCORE ? (
                <div className="flex shrink-0 items-center gap-1">
                  <StarMeter
                    fraction={0}
                    className="size-3!"
                    outlineClassName="text-yellow-500/90"
                    unfilledStyle="outline"
                  />
                  <p className="text-sm leading-none font-medium text-foreground tabular-nums">
                    {normalizeScoreToFive(agent.stats.lifetimeAvgScore ?? 0).toFixed(1)}
                  </p>
                </div>
              ) : (
                <div className="flex shrink-0 items-center gap-1">
                  <PiTrophyBold className={cn(`size-4 text-brand/90`)} />
                  <p className="text-base leading-none font-medium text-foreground tabular-nums">
                    {toComma(agent.stats.platformScore, 2, 0)}
                  </p>
                </div>
              )}
              <p className="mt-0.75 text-[11px] text-foreground/45 tabular-nums">
                {toComma(agent.stats.feedbackCount, 0)}
                <span className="ml-0.5 tracking-tight">{t.reviews}</span>
              </p>
            </div>
          )}
        </div>
        {/* 설명 */}
        <div className="mt-3 w-full overflow-hidden text-left">
          <p className="line-clamp-3 max-h-14 text-left text-[13px] leading-[1.45]! whitespace-normal text-foreground/70">
            {description}
          </p>
          {!description && (
            <p className="text-left text-[13px] text-foreground/50 italic">
              No description available.
            </p>
          )}
        </div>
      </div>
      {/* 태그 */}
      <div className="flex w-full items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <span className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/70">
            <NetworkIcon
              network={agent.network}
              className="-mt-0.5 mr-1 inline-block size-3"
            />
            <span className="tracking-tight">{t.networks[agent.network]}</span>
          </span>
          {/* {agent.categories.slice(0, 1).map((category) => (
            <span
              key={category}
              className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium tracking-tight text-foreground/70"
            >
              {t.categories[category]}
            </span>
          ))} */}
          {/* {agent.x402Support && (
            <span className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium tracking-tight text-foreground/70">
              x402
            </span>
          )} */}
        </div>
        <div className="flex grow items-center justify-end gap-1.5">
          <span
            className={cn('inline-block size-1.5 rounded-full outline-2', {
              'animate-pulse bg-positive outline-positive/30': agent.active,
              'bg-negative outline-negative/30': !agent.active,
            })}
          />
          <span className="text-[11px] font-medium text-foreground/70">
            {agent.active ? t.active : t.inactive}
          </span>
        </div>
      </div>
    </Button>
  );
}
