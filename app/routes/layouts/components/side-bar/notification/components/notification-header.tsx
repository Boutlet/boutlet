import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, debounce } from '~/lib/utils';
import { useNotificationStore } from '~/stores/use-notification-store';

interface Props {
  scrolled?: boolean;
  className?: string;
}

export default function NotificationHeader({ scrolled, className }: Props) {
  const { t } = useRootLoaderData();
  const { notifications, markAllAsRead, highlightedIds } = useNotificationStore();

  const debouncedMarkAllAsRead = debounce(markAllAsRead, 200);

  return (
    <div
      className={cn(
        'sticky top-0 z-20',
        'box-content flex h-12 max-w-full items-center justify-between gap-1 bg-input text-foreground',
        'border-b border-transparent px-4 transition-[border-bottom] duration-75 @xl:px-5 @2xl:px-6',
        { 'border-border': scrolled },
        className,
      )}
    >
      <div>
        <h2 className="text-sm font-normal text-muted-foreground">
          {t.sideBar.notifications.notifications}
        </h2>
      </div>
      {/* 메세지 전체 삭제 */}
      <div className="min-h-8">
        {notifications && highlightedIds.size > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-foreground/80"
            onClick={(e) => {
              e.stopPropagation();
              debouncedMarkAllAsRead();
            }}
          >
            {t.sideBar.notifications.readAll}
          </Button>
        )}
      </div>
    </div>
  );
}
