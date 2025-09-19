import { useEffect, useRef, useState } from 'react';

import { ScrollArea } from '~/components/ui/scroll-area';
import { useLogging } from '~/hooks/use-logging/use-logging';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import AlertHeader from './components/alert-header';
import AlertItem from './components/alert-item';

export default function Alerts() {
  const { t } = useRootLoaderData();
  const { logs } = useLogging();

  // * 스크롤 위치 최하단으로
  const prevLastLogId = useRef<string>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (
      scrollRef.current &&
      logs.length > 0 &&
      logs[logs.length - 1].id !== prevLastLogId.current
    ) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      prevLastLogId.current = logs[logs.length - 1].id;
    }
  }, [logs]);

  useEffect(() => {
    // console.log('logs', logs);
  }, [logs]);

  return (
    <div className="flex h-full flex-col bg-input text-foreground">
      {/* 메세지 영역 */}
      <ScrollArea
        ref={scrollRef}
        className="h-[calc(100vh-500px)] shrink-1 grow-1"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop > 8 && !scrolled) {
            setScrolled(true);
          } else if (e.currentTarget.scrollTop <= 8 && scrolled) {
            setScrolled(false);
          }
        }}
      >
        <AlertHeader
          className={cn('transition-[border-bottom] duration-75', {
            'border-b': scrolled,
          })}
          empty={logs.length === 0}
        />
        <div className="flex flex-col gap-2 p-4">
          {logs.map((log) => (
            <AlertItem key={log.id} log={log} />
          ))}
          {logs.length === 0 && (
            <p className="mt-8 w-full truncate text-center text-xs text-muted-foreground/80">
              {t.sideBar.alerts.noAlerts}
            </p>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
