import { useState } from 'react';
import { FiPlus } from 'react-icons/fi';

import { Button } from '~/components/ui/button';
import { Sheet, SheetTrigger } from '~/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import ChannelSheetContent from './components/channel-sheet-content';

interface Props {
  className?: string;
}

export default function FeedChannelSheet({ className }: Props) {
  const { t } = useRootLoaderData();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      {/* Sheet 오픈 버튼 */}
      <SheetTrigger
        render={(sheetProps) => (
          <Tooltip>
            <TooltipTrigger
              {...sheetProps}
              render={(props) => (
                <Button
                  {...props}
                  variant="ghost"
                  size="icon-sm"
                  className={cn('text-foreground/80', className)}
                >
                  <FiPlus className="size-5 d:size-4" />
                </Button>
              )}
            />
            <TooltipContent side="bottom">{t.sideBar.feed.newTab}</TooltipContent>
          </Tooltip>
        )}
      />

      <ChannelSheetContent open={isOpen} onOpenChange={setIsOpen} />
    </Sheet>
  );
}
