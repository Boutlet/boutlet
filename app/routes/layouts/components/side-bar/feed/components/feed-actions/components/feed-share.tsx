import { FaMarkdown } from 'react-icons/fa';
import { FiPaperclip } from 'react-icons/fi';
import { RiShare2Line } from 'react-icons/ri';

import type { ClientSocial } from '~/common/types/client-data.types';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useClipboard from '~/hooks/use-clipboard';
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
      <DropdownMenuContent>
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            copy(`${window.location.href}&feed=${bts(social._id)}`);
          }}
        >
          <FiPaperclip />
          {t.sideBar.feed.reactions.copyLink}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            const { protocol, host } = window.location;
            copy(`${protocol}//${host}/md/socials/${bts(social._id)}`);
          }}
        >
          <FaMarkdown />
          {t.sideBar.feed.reactions.copyMdLink}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
