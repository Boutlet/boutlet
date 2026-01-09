import { FiPaperclip } from 'react-icons/fi';
import { RiShare2Line } from 'react-icons/ri';

import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useClipboard from '~/hooks/use-clipboard';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { bts, cn } from '~/lib/utils';

interface Props {
  social: ClientSocial;
  size?: 'sm' | 'md';
}

export default function FeedShare({ social, size = 'sm' }: Props) {
  const { t } = useRootLoaderData();
  const { copy } = useClipboard();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={(props) => (
          <Tooltip>
            <TooltipTrigger
              render={(tooltipProps) => (
                <Button
                  {...props}
                  {...tooltipProps}
                  size={size === 'sm' ? 'icon-sm' : 'icon'}
                  variant="ghost"
                  className="rounded-xl text-muted-foreground hover:bg-primary/5 hover:text-primary"
                  onClick={(e) => e.stopPropagation()}
                >
                  <RiShare2Line
                    className={cn('size-4.5', { 'size-5.25': size === 'md' })}
                  />
                </Button>
              )}
            />
            <TooltipContent side="bottom">
              {t.sideBar.feed.reactions.share}
            </TooltipContent>
          </Tooltip>
        )}
        onClick={(e) => e.stopPropagation()}
      />
      <DropdownMenuContent
        onClick={(e) => {
          e.stopPropagation();
          copy(`${window.location.href}&feed=${bts(social._id)}`);
        }}
      >
        <DropdownMenuItem>
          <FiPaperclip />
          {t.sideBar.feed.reactions.copyLink}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
