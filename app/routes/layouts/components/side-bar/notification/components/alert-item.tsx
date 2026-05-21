import { CircleAlert, CircleCheck, Info, Loader, TriangleAlert } from 'lucide-react';

import { LogLevel } from '~/common/constants';
import type { Log } from '~/hooks/use-logging/use-logging';
import { cn } from '~/lib/utils';

const TOAST_ICONS: {
  [key: string]: React.ReactNode;
} = {
  loading: <Loader className="animate-spin" />,
  success: <CircleCheck />,
  error: <CircleAlert />,
  info: <Info />,
  warning: <TriangleAlert />,
};

interface Props {
  log: Log;
}

export default function AlertItem({ log }: Props) {
  return (
    <div
      className={cn(
        'flex w-full items-center justify-between gap-1.5 rounded-lg bg-popover bg-clip-padding p-4 shadow-sm',
        log.level === LogLevel.SUCCESS && 'bg-success/20 text-success-foreground',
        log.level === LogLevel.ERROR && 'bg-danger/20 text-danger-foreground',
        log.level === LogLevel.INFO && 'bg-info/20 text-info-foreground',
        log.level === LogLevel.WARN && 'bg-warning/20 text-warning-foreground',
      )}
    >
      <div className="flex items-center gap-2.5">
        {log.level && TOAST_ICONS[log.level] && (
          <div
            className="shrink-0 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5"
            data-slot="toast-icon"
          >
            {TOAST_ICONS[log.level]}
          </div>
        )}

        <div className="flex flex-col">
          <p className="text-sm">{log.message}</p>
          {log.title && log.description && (
            <p className="mt-1 text-xs text-popover-foreground/80">{log.description}</p>
          )}
        </div>
      </div>
      {/* TODO: Toast Action */}
    </div>
  );
}
