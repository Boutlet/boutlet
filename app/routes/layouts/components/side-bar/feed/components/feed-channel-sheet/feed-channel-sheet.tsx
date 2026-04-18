import { useState } from 'react';
import { FiPlus } from 'react-icons/fi';

import { Button } from '~/components/ui/button';
import { Sheet, SheetTrigger } from '~/components/ui/sheet';

// import useRootLoaderData from '~/hooks/use-root-loader-data';
// import { useFeedStore } from '~/stores/use-feed-store';
import ChannelSheetContent from './components/channel-sheet-content';

export default function FeedChannelSheet() {
  // const { t } = useRootLoaderData();
  // const { feedTabs } = useFeedStore();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <div className="flex flex-1 flex-col items-start @4xl:flex-row @4xl:gap-3">
        <div className="flex w-full justify-between gap-4 @4xl:w-auto">
          {/* Sheet 오픈 버튼 */}
          <SheetTrigger
            render={(props) => (
              <Button
                {...props}
                variant="ghost"
                size="icon"
                className="rounded-full text-muted-foreground"
              >
                <FiPlus className="size-4.25" />
              </Button>
            )}
          />
        </div>
      </div>

      <ChannelSheetContent open={isOpen} onOpenChange={setIsOpen} />
    </Sheet>
  );
}
