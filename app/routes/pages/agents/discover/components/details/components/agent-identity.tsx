import { memo, useMemo } from 'react';

import { Language } from '~/common/config';
import { LinkName } from '~/common/constants';
import VerifiedFill from '~/components/svg/verified-fill.svg?react';
import { Avatar } from '~/components/ui/avatar';
import { LinkIconProject } from '~/components/ui/link-icon';
import NetworkIcon from '~/components/ui/network-icon';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import { useLanguage } from '~/hooks/use-language';
import { cn } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import { TMP_AGENT_TOOLS } from '~/routes/layouts/components/side-bar/agent/data/tmp-agents';

import useAgentsDiscoverLoaderData from '../../../hooks/use-agents-discover-loader-data';

interface Props {
  agent: Erc8004Agent;
}

export default memo(function AgentIdentity({ agent }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const [language] = useLanguage();

  const links = useMemo(() => {
    const items: { name: LinkName; link: string }[] = [];
    if (agent.serviceNames.includes('web')) {
      const link = agent.services.find((s) => s.name.toLowerCase() === 'web')?.endpoint;
      if (link) items.push({ name: LinkName.WEBSITE, link });
    }
    if (agent.serviceNames.includes('twitter')) {
      const link = agent.services.find(
        (s) => s.name.toLowerCase() === 'twitter',
      )?.endpoint;
      if (link) items.push({ name: LinkName.X, link });
    }
    if (agent.serviceNames.includes('email')) {
      const link = agent.services.find((s) => s.name.toLowerCase() === 'email')?.endpoint;
      if (link) items.push({ name: LinkName.EMAIL, link });
    }
    return items;
  }, [agent.serviceNames, agent.services]);

  return (
    <div>
      <div className="flex items-center gap-3.5 @2xl:gap-4">
        {/* 아바타 */}
        <div className="relative left-0.5 @4xl:left-0">
          <Avatar
            src={agent.image}
            fallback={agent.name?.substring(0, 2) || 'AI'}
            className="size-14! shrink-0 rounded-2xl outline-2 outline-accent @2xl:size-16!"
          />
          <span className="absolute right-0 bottom-0 size-2.5 rounded-full bg-accent outline-5 outline-accent" />
          <span
            className={cn(
              'absolute right-0 bottom-0 z-10 inline-block size-2.5 rounded-full outline-3',
              {
                'animate-pulse bg-positive outline-positive/30': agent.active,
                'bg-negative outline-negative/30': !agent.active,
              },
            )}
          />
        </div>

        <div className="grow">
          {/* 이름 */}
          <div className="flex shrink items-center gap-2">
            <h3
              className={cn(
                'line-clamp-2 text-xl leading-[1.1] font-semibold @2xl:text-2xl',
                {
                  'tracking-tight!':
                    language === Language.KO
                      ? agent.name.length > 12 && agent.name.length < 18
                      : agent.name.length > 14 && agent.name.length < 20,
                  'text-[18px]! @2xl:text-[22px]!':
                    language === Language.KO
                      ? agent.name.length >= 22
                      : agent.name.length >= 24,
                  'text-[16px]! @2xl:text-[20px]!':
                    language === Language.KO
                      ? agent.name.length >= 26
                      : agent.name.length >= 30,
                },
              )}
            >
              {agent.name}
            </h3>
            {/* TODO: 인증 데이터 연동 */}
            {TMP_AGENT_TOOLS[agent.id] && (
              <VerifiedFill className="size-5.5 text-brand" />
            )}
          </div>

          <div className="mt-0.5 flex w-full items-center justify-between gap-1">
            {/* 네트워크, 에이전트 ID */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-0.75 font-medium text-foreground/60">
                <NetworkIcon network={agent.network} className="inline-block size-3.5" />
                <span className="text-[13px] tracking-tight">
                  {t.networks[agent.network]}
                </span>
              </div>
              <p className="text-[13px] text-muted-foreground/70">
                #{agent.agentTokenId}
              </p>
            </div>
            {/* 링크 */}
            <div className="flex min-h-8 items-center gap-0.5">
              <TooltipProvider delay={100}>
                {links.map((link) => (
                  <Tooltip key={link.name}>
                    <TooltipTrigger>
                      <LinkIconProject
                        linkName={link.name}
                        size="icon-fit"
                        href={link.name === 'email' ? `mailto:${link.link}` : link.link}
                        className="text-muted-foreground"
                      />
                    </TooltipTrigger>
                    <TooltipContent side="top">{t.links[link.name]}</TooltipContent>
                  </Tooltip>
                ))}
              </TooltipProvider>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
