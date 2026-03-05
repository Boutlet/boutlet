import { useState } from 'react';
import { AiOutlinePicture } from 'react-icons/ai';
import { HiOutlineChat } from 'react-icons/hi';
import { IoIosMore } from 'react-icons/io';

import { LinkName } from '~/common/constants';
import VerifiedFill from '~/components/svg/verified-fill.svg?react';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import Link from '~/components/ui/link';
import { LinkIcon } from '~/components/ui/link-icon';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useCachedTranslate } from '~/hooks/use-translate/use-cached-translate';
import { cn, formatQuery } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import { AgentTool } from '~/stores/use-agent-store';

import { TMP_AGENT_TOOLS } from '../../../data/tmp-agents';

interface Props {
  agent: Erc8004Agent;
  onAgentClick: (agent: Erc8004Agent, tool: AgentTool) => void;
  className?: string;
}

export default function AgentListItem({ agent, onAgentClick, className }: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const [isHovered, setIsHovered] = useState(false);
  const [description] = useCachedTranslate(agent.description, language);

  return (
    <Button
      variant="outline"
      // onClick={() => onClick?.(agent)}
      className={cn(
        'h-auto w-full flex-col items-start justify-start gap-0 rounded-xl shadow-sm shadow-border/70 dark:shadow-none',
        'group relative overflow-visible rounded-lg bg-transparent p-2 shadow-none hover:bg-transparent',
        'transform border border-transparent transition-[translate,border-color,background-color,box-shadow] duration-150',
        { 'border-ring/50! bg-background!': agent.active && isHovered },
        { 'opacity-20': !agent.active },
        className,
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="flex w-full grow items-center justify-between gap-2">
        {/* 아바타, 이름, 인증 아이콘 */}
        <div className="flex max-w-3/4 shrink items-center gap-2.5 text-start">
          <div className="relative">
            <Avatar
              src={agent.image}
              fallback={agent.name?.substring(0, 2) || 'AI'}
              className="size-8.5 shrink-0 rounded-lg"
            />
            <span className="absolute right-px bottom-px size-1.75 rounded-full bg-accent outline-2 outline-accent" />
            <span
              className={cn(
                'absolute right-px bottom-px z-10 inline-block size-1.75 rounded-full outline-2',
                {
                  'bg-positive outline-positive/30': agent.active,
                  'bg-negative outline-negative/30': !agent.active,
                },
              )}
            />
          </div>
          <div className="overflow-hidden">
            <div className="min-w-0">
              <h3
                className={cn(
                  'max-h-8.5 truncate text-[15px] leading-[1.15]! font-semibold tracking-tight',
                  { 'text-[14px]': (agent.name?.length ?? 0) >= 20 },
                )}
              >
                <span className="mr-1">{agent.name || 'No Name'}</span>
                {/* TODO: 인증 데이터 연동 */}
                {TMP_AGENT_TOOLS[agent.id] && agent.active && (
                  <VerifiedFill className="mb-px inline-block size-3.5 align-text-bottom text-brand" />
                )}
              </h3>
            </div>
            <p className="mt-1 truncate text-[11px] leading-none font-normal text-muted-foreground/80">
              {description}
            </p>
          </div>
        </div>
        <div>
          <TooltipProvider delay={200}>
            {/* 채팅 */}
            {TMP_AGENT_TOOLS[agent.id]?.tools.includes(AgentTool.CHAT) && (
              <Tooltip>
                <TooltipTrigger
                  render={(props) => (
                    <Button
                      {...props}
                      size="icon"
                      variant="ghost"
                      className="h-8.5 cursor-pointer text-muted-foreground hover:bg-primary/5 hover:text-primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAgentClick?.(agent, AgentTool.CHAT);
                      }}
                    >
                      <HiOutlineChat />
                    </Button>
                  )}
                />
                <TooltipContent side="bottom">채팅하기</TooltipContent>
              </Tooltip>
            )}
            {/* 컨텐츠 생성 */}
            {TMP_AGENT_TOOLS[agent.id]?.tools.includes(AgentTool.GEN_CONTENT) && (
              <Tooltip>
                <TooltipTrigger
                  render={(props) => (
                    <Button
                      {...props}
                      size="icon"
                      variant="ghost"
                      className="h-8.5 cursor-pointer text-muted-foreground hover:bg-primary/5 hover:text-primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAgentClick?.(agent, AgentTool.GEN_CONTENT);
                      }}
                    >
                      <AiOutlinePicture />
                    </Button>
                  )}
                />
                <TooltipContent side="bottom">컨텐츠 생성하기</TooltipContent>
              </Tooltip>
            )}
          </TooltipProvider>
          {/* 추가 메뉴 */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={(props) => (
                <Button
                  {...props}
                  size="icon"
                  variant="ghost"
                  className="h-8.5 cursor-pointer text-muted-foreground hover:bg-primary/5 hover:text-primary"
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                >
                  <IoIosMore />
                </Button>
              )}
            />
            <DropdownMenuContent>
              <Link
                to={{
                  pathname: `/agents/discover`,
                  search: formatQuery({
                    orderBy: 'platform-score',
                    details: agent.id,
                  }),
                }}
              >
                <DropdownMenuItem className="">
                  <Avatar
                    src={agent.image}
                    fallback={agent.name?.substring(0, 2) || 'AI'}
                    className="size-4"
                  />
                  자세히 보기
                </DropdownMenuItem>
              </Link>
              {agent.serviceNames.includes('web') && (
                <a
                  href={agent.services.find((s) => s.name === 'web')?.endpoint}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <DropdownMenuItem className="">
                    <LinkIcon linkName={LinkName.WEBSITE} />
                    {t.links.website}
                  </DropdownMenuItem>
                </a>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </Button>
  );
}
