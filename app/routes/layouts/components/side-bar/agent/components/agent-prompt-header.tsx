import { useMemo } from 'react';
import { AiOutlinePicture } from 'react-icons/ai';
import { HiOutlineChat } from 'react-icons/hi';
import { IoIosMore } from 'react-icons/io';
import { IoArrowBackOutline } from 'react-icons/io5';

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
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, formatQuery } from '~/lib/utils';
import { AgentTool, useAgentStore } from '~/stores/use-agent-store';

import { TMP_AGENT_TOOLS } from '../data/tmp-agents';

interface Props {
  tool: AgentTool;
  className?: string;
}

export default function AgentPromptHeader({ tool, className }: Props) {
  const { t } = useRootLoaderData();
  const { agent } = useAgentStore();
  const [, setQueries] = useQueries<{ agent?: string; tool?: AgentTool }>();
  const handleBack = () => {
    setQueries(() => {
      const params = new URLSearchParams(window.location.search);
      params.delete('agent');
      params.delete('tool');
      return params;
    });
  };

  const ToolIcon = useMemo(() => {
    switch (tool) {
      case AgentTool.CHAT:
        return HiOutlineChat;
      case AgentTool.GEN_CONTENT:
        return AiOutlinePicture;
      default:
        return HiOutlineChat;
    }
  }, [tool]);

  return (
    <div
      className={cn(
        'sticky top-0 z-10',
        'flex h-12 items-center justify-between gap-4 bg-input/95 px-2 text-foreground d:bg-input',
        className,
      )}
    >
      {/* 좌측 */}
      <div className="flex items-center gap-2">
        <Tooltip>
          <TooltipTrigger>
            <Button
              variant="ghost"
              size="icon-fit"
              onClick={handleBack}
              className="text-foreground/40"
            >
              <IoArrowBackOutline />
            </Button>
          </TooltipTrigger>
          <TooltipContent>뒤로 가기</TooltipContent>
        </Tooltip>
        <div className="flex items-center gap-2">
          {/* 툴 아이콘 */}
          <div>
            <ToolIcon className="size-5 text-foreground/90" />
          </div>
        </div>
      </div>

      {/* 가운데 */}
      <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 overflow-hidden text-start">
        <div className="min-w-0">
          <h3
            className={cn(
              'max-h-8.5 max-w-55 truncate text-[15px] leading-[1.15]! font-semibold tracking-tight',
              {
                'text-[14px]': (agent.name?.length ?? 0) >= 20,
                'tracking-tighter': (agent.name?.length ?? 0) >= 16,
              },
            )}
          >
            <span className="mr-1">{agent.name || 'No Name'}</span>
            {TMP_AGENT_TOOLS[agent.id] && (
              <VerifiedFill className="mb-px inline-block size-3.5 align-text-bottom text-brand" />
            )}
          </h3>
        </div>
      </div>

      {/* 우측 */}
      <div>
        {/* 추가 메뉴 */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={(props) => (
              <Button
                {...props}
                size="icon-sm"
                variant="ghost"
                className="text-foreground/40"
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
  );
}
