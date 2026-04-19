import { useState } from 'react';
import { FiPlus } from 'react-icons/fi';

import { Button } from '~/components/ui/button';
import { Sheet, SheetTrigger } from '~/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useRootLoaderData from '~/hooks/use-root-loader-data';

import ChannelSheetContent from './components/channel-sheet-content';

export default function FeedChannelSheet() {
  const { t } = useRootLoaderData();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <div className="flex flex-1 flex-col items-start @4xl:flex-row @4xl:gap-3">
        <div className="flex w-full justify-between gap-4 @4xl:w-auto">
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
                      size="icon"
                      className="text-foreground/80"
                    >
                      <FiPlus className="size-4.25" />
                    </Button>
                  )}
                />
                <TooltipContent side="bottom">{t.sideBar.feed.newTab}</TooltipContent>
              </Tooltip>
            )}
          />
        </div>
      </div>

      <ChannelSheetContent open={isOpen} onOpenChange={setIsOpen} />
    </Sheet>
  );
}
