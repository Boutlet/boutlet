import { CheckIcon } from 'lucide-react';

import RoundProgress from '~/components/motion/rounded-progress';
import { InfoTooltip } from '~/components/ui/info-tooltip';
import { StarMeter } from '~/components/ui/star-rating';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import { cn, normalizeScoreToFive, toComma } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import useAgentsDiscoverLoaderData from '~/routes/pages/agents/discover/hooks/use-agents-discover-loader-data';

interface Props {
  agent: Erc8004Agent;
  className?: string;
}

export default function AgentPlatformScore({ agent, className }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const [language] = useLanguage();

  return (
    <section className={cn('grid w-full grid-cols-1 gap-4 @2xl:grid-cols-3', className)}>
      {/* 리뷰 점수 */}
      <div className="order-2 rounded-lg border bg-accent/30 px-4.5 py-5 @2xl:order-1 @2xl:px-4 @4xl:px-4.5">
        <h3 className="text-sm font-medium text-foreground/80">
          {t.overview.reviewScore}
        </h3>
        <div className="flex h-full w-full flex-col justify-center gap-2">
          <div className="flex w-full items-center justify-center gap-2">
            <StarMeter fraction={1} className="size-6.5!" unfilledStyle="solid" />
            <p className="text-2xl leading-none font-medium text-foreground tabular-nums">
              {normalizeScoreToFive(agent.stats.lifetimeAvgScore ?? 0).toFixed(1)}
            </p>
          </div>

          <p className="text-center text-sm text-muted-foreground">
            {toComma(agent.stats.feedbackCount ?? 0)}
            <span className="ml-1">{t.overview.reviews}</span>
          </p>

          <div className="mt-2 w-full space-y-1.5">
            <div className="flex w-full items-center justify-baseline gap-2">
              <h4 className="grow text-[13px] text-muted-foreground">
                {t.overview.last30Days}
              </h4>
              <div className="flex items-center justify-center gap-1.5">
                <StarMeter fraction={1} className="size-3!" unfilledStyle="solid" />
                <p className="text-base leading-none font-medium text-foreground tabular-nums">
                  {normalizeScoreToFive(agent.stats.last30dAvgScore ?? 0).toFixed(1)}
                </p>
              </div>
            </div>
            <div className="flex w-full items-center justify-baseline gap-2">
              <h4 className="grow text-[13px] text-muted-foreground">
                {t.overview.last7Days}
              </h4>
              <div className="flex items-center justify-center gap-1.5">
                <StarMeter fraction={1} className="size-3!" unfilledStyle="solid" />
                <p className="text-base leading-none font-medium text-foreground tabular-nums">
                  {normalizeScoreToFive(agent.stats.last7dAvgScore ?? 0).toFixed(1)}
                </p>
              </div>
            </div>

            <div className="mt-0.5 mb-1.5 flex w-full items-center justify-baseline gap-2">
              <h4 className="grow text-[13px] text-muted-foreground">
                {t.overview.lastReview}
              </h4>
              <time className="text-[13px] text-foreground/80">
                {getTimeAgo(agent.stats.lastFeedbackAt, language)}
              </time>
            </div>
          </div>
        </div>
      </div>

      {/* 서비스 점수 */}
      <div className="order-3 rounded-lg border bg-accent/30 px-4.5 py-5 @2xl:order-2 @2xl:px-4 @4xl:px-4.5">
        <h3 className="text-sm font-medium text-foreground/80">
          {t.overview.agentServices}
        </h3>
        <div className="grid h-full w-full grid-cols-2 content-center justify-center gap-2 pt-3 pb-4 @2xl:grid-cols-1 @2xl:pt-2 @2xl:pb-3">
          {['a2a', 'mcp', 'oasf'].map((service) => (
            <AgentServiceActive
              key={service}
              serviceName={service.toUpperCase()}
              isActive={agent.serviceNames.includes(service)}
              tooltip={t.overview.tooltips[service]}
            />
          ))}
          <AgentServiceActive
            serviceName="x402"
            isActive={agent.x402Support}
            tooltip={t.overview.tooltips.x402}
          />
        </div>
      </div>

      {/* 총점 */}
      <div className="order-1 rounded-lg border border-brand/60 bg-brand/3 px-4.5 py-5 @2xl:order-3 @2xl:px-4 @4xl:px-4.5">
        <h3 className="mb-3 text-sm font-medium text-foreground/80">
          {t.overview.overallScore}
        </h3>
        <RoundProgress
          value={agent.stats.platformScore}
          maxValue={100}
          size={150}
          className="text-brand/85"
          valueClassName="text-brand"
        />
      </div>
    </section>
  );
}

interface AgentServiceActiveProps {
  serviceName: string;
  tooltip: string;
  isActive: boolean;
}

function AgentServiceActive({ serviceName, tooltip, isActive }: AgentServiceActiveProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-2 rounded-md bg-muted px-3 py-2 font-medium text-muted-foreground @2xl:py-1 @2xl:text-sm',
        { 'bg-positive/10 text-positive': isActive },
      )}
    >
      <div className="flex items-center gap-1.25">
        <span className="text-base">{serviceName}</span>
        <InfoTooltip className="size-2.75">
          {tooltip.split('\n').map((line, index) => (
            <p key={index}>{line}</p>
          ))}
        </InfoTooltip>
      </div>
      <div>
        {isActive && <CheckIcon className="size-4 text-positive @2xl:size-3.5" />}
      </div>
    </div>
  );
}
