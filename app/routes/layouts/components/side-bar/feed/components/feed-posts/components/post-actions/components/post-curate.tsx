import type { SafePost } from '~/common/types/data.types';
import CurateUp from '~/components/svg/curate-up.svg?react';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

interface Props {
  post: SafePost;
  size?: 'sm' | 'md';
}

export default function PostCurate({ post: _post, size = 'sm' }: Props) {
  const { t, user: _user } = useRootLoaderData();
  const { setCurateDialogOpen } = useSideMenuStore();

  return (
    <Tooltip>
      <TooltipTrigger
        render={(props) => (
          <Button
            {...props}
            size={size === 'sm' ? 'icon-sm' : 'icon'}
            variant="ghost"
            className={cn(
              'rounded-xl text-muted-foreground hover:bg-primary/5 hover:text-primary',
            )}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              setCurateDialogOpen(true);
            }}
          >
            <CurateUp
              className={cn('relative top-[0.5px] size-5.25', {
                'top-0 size-5.75': size === 'md',
              })}
            />
          </Button>
        )}
      />
      <TooltipContent side="bottom">{t.sideBar.feed.reactions.bookmark}</TooltipContent>
    </Tooltip>
  );
}
