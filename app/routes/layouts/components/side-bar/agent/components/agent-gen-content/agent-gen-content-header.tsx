import { IoArrowBackOutline } from 'react-icons/io5';

import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import type { AgentTool } from '~/stores/use-agent-store';

interface Props {
  className?: string;
}

export default function AgentGenContentHeader({ className }: Props) {
  const { t: _t } = useRootLoaderData();
  const [, setQueries] = useQueries<{ agent?: string; tool?: AgentTool }>();
  const handleBack = () => {
    setQueries(() => {
      const params = new URLSearchParams(window.location.search);
      params.delete('agent');
      params.delete('tool');
      return params;
    });
  };

  return (
    <div
      className={cn(
        'sticky top-0 z-10',
        'flex h-12 items-center justify-between gap-4 bg-input/95 px-2 text-foreground d:bg-input',
        className,
      )}
    >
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
      </div>
    </div>
  );
}
