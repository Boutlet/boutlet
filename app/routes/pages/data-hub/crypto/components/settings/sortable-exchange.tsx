import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { XIcon } from 'lucide-react';
import { RxDragHandleDots2 } from 'react-icons/rx';

import type { Exchange } from '~/common/constants';
import { ExchangeIcon } from '~/components/elements/markets/exchange-icon';
import { Button } from '~/components/ui/button';
import { useMobileOrTabletQuery } from '~/hooks/use-media-query';
import { cn } from '~/lib/utils';

import useCryptoLoaderData from '../../hooks/use-crypto-loader-data';

interface Props {
  id: string;
  exchange: Exchange;
  remove: (id: string) => void;
  blockHover?: boolean;
  className?: string;
}

export default function SortableExchange({
  id,
  exchange,
  blockHover,
  remove,
  className,
}: Props) {
  const { t } = useCryptoLoaderData();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isMobileOrTablet = useMobileOrTabletQuery();

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        'hover-visible-aside relative grid aspect-square flex-1 place-items-center rounded-xl border',
        'bg-secondary text-secondary-foreground/85 shadow-border/70 hover:bg-secondary/75 dark:text-foreground/70',
        {
          'shadow-sm dark:shadow-none': !isDragging,
          'opacity-50 ring-2 ring-primary': isDragging,
        },
        className,
      )}
      {...attributes}
      {...listeners}
    >
      <div className="flex flex-col items-center justify-center gap-1 t:gap-1.5">
        {isMobileOrTablet && !blockHover && (
          <>
            <Button
              variant="ghost"
              size="icon-xs"
              className="absolute top-[0.5px] left-[0.5px] size-4.5 hover:bg-transparent t:top-0.5 t:left-0.5"
            >
              <RxDragHandleDots2 className="size-2.75 t:size-3" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              className="absolute top-[0.5px] right-[0.5px] size-4.5 t:top-0.5 t:right-0.5"
              onClick={() => remove(exchange)}
            >
              <XIcon className="size-2.75 t:size-3" />
            </Button>
          </>
        )}
        {(!blockHover || isDragging) && (
          <aside className="top-px left-px hidden p-0.5 d:block">
            <Button
              variant="ghost"
              size="icon-xs"
              className="size-4.5 hover:bg-transparent"
            >
              <RxDragHandleDots2 className="size-3" />
            </Button>
          </aside>
        )}
        {!blockHover && (
          <aside className="top-px right-px hidden p-0.5 d:block">
            <Button
              variant="ghost"
              size="icon-xs"
              className="size-4.5"
              onClick={() => remove(exchange)}
            >
              <XIcon className="size-3" />
            </Button>
          </aside>
        )}
        <ExchangeIcon exchange={exchange} className="mt-1 size-6 d:mt-0" />
        <p className="text-[10px] font-medium tracking-tight t:text-xs t:tracking-normal">
          {t.exchanges[exchange]}
        </p>
      </div>
    </li>
  );
}
