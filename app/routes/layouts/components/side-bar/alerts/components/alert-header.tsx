// import { useState } from 'react';

// import { Button } from '~/components/ui/button';
// import { useLogging } from '~/hooks/use-logging/use-logging';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

// import AlertClearDialog from './alert-clear-dialog';

interface Props {
  empty?: boolean;
  className?: string;
}

export default function AlertHeader({ className }: Props) {
  const { t } = useRootLoaderData();
  // const [open, setOpen] = useState(false);
  // const { clearLogs } = useLogging();

  return (
    <div
      className={cn(
        'sticky top-0 z-10',
        'flex min-h-13 items-center justify-between gap-4 bg-input/95 py-2 pr-4 pl-4 text-foreground d:bg-input',
        className,
      )}
    >
      <div>
        <h2 className="text-sm font-normal text-muted-foreground">
          {t.sideBar.alerts.alertMessages}
        </h2>
      </div>
      {/* 메세지 전체 삭제 */}
      {/* <div className="min-h-8">
        {!empty && (
          <Button
            variant="ghost"
            size="sm"
            className="cursor-pointer text-muted-foreground hover:bg-destructive hover:text-destructive-foreground"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(true);
            }}
          >
            {t.words.clear}
          </Button>
        )}
        <AlertClearDialog open={open} onOpenChange={setOpen} onClear={clearLogs} />
      </div> */}
    </div>
  );
}
