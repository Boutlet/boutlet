import { FaMarkdown } from 'react-icons/fa';
import { FiPaperclip } from 'react-icons/fi';

import type { SafePost } from '~/common/types/data.types';
import Share from '~/components/svg/share.svg?react';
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
import { cn } from '~/lib/utils';

interface Props {
  post: SafePost;
  size?: 'sm' | 'md';
}

export default function PostShare({ post, size = 'sm' }: Props) {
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
                  <Share className={cn('size-4!', { 'size-4.75!': size === 'md' })} />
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
            // TODO: 포스트 전용 페이지로 링크 교체 필요
            const queryExists = new URLSearchParams(window.location.search).has('post');
            copy(
              queryExists
                ? `${window.location.href}`
                : `${window.location.href}&post=${post.id}`,
            );
          }}
        >
          <FiPaperclip />
          {t.sideBar.feed.reactions.copyLink}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            const { protocol, host } = window.location;
            copy(`${protocol}//${host}/posts/${post.id}.md`);
          }}
        >
          <FaMarkdown />
          {t.sideBar.feed.reactions.copyMdLink}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
