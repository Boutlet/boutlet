import { AnimateNumber } from 'motion-plus/react';
import numbro from 'numbro';
import { formatUnits } from 'viem';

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

export default function PostCurate({ post, size = 'sm' }: Props) {
  const { t } = useRootLoaderData();
  const { setCurateDialogOpen } = useSideMenuStore();

  return (
    <Tooltip>
      <TooltipTrigger
        render={(props) => (
          <Button
            {...props}
            size={size}
            variant="ghost"
            className="w-fit gap-1.5 rounded-xl px-2 text-xs text-muted-foreground hover:bg-primary/5 hover:text-primary"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              useSideMenuStore.getState().setSelectedPost(post);
              setCurateDialogOpen(true);
            }}
          >
            <CurateUp
              className={cn('relative top-[0.5px] size-5.25', {
                'top-0 size-5.75': size === 'md',
              })}
            />
            {post.curationPool?.totalPrincipalAtomic > 0 && (
              <AnimateNumber
                className={cn('text-xs tracking-tight', {
                  'text-sm': size === 'md',
                })}
                transition={{
                  layout: { duration: 0 },
                  opacity: { ease: 'linear' },
                  y: { type: 'spring', visualDuration: 0.4, bounce: 0.2 },
                }}
                initial={false}
              >
                {numbro(
                  formatUnits(
                    BigInt(post.curationPool.totalPrincipalAtomic),
                    post.curationPool.tokenDecimals ?? 6,
                  ),
                )
                  .format({ average: true, mantissa: 2 })
                  .toUpperCase()}
              </AnimateNumber>
            )}
          </Button>
        )}
      />
      <TooltipContent side="bottom">{t.curate.curate}</TooltipContent>
    </Tooltip>
  );
}
