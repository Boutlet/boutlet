import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { restrictToHorizontalAxis, restrictToParentElement } from '@dnd-kit/modifiers';
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
} from '@dnd-kit/sortable';
import { useMemo, useState } from 'react';

import { ExchangeIcon } from '~/components/elements/markets/exchange-icon';
import LogoIcon from '~/components/svg/logo-icon.svg?react';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

import useCryptoLoaderData from '../../hooks/use-crypto-loader-data';
import SortableExchange from './sortable-exchange';
import { type ExItem } from './ticker-settings-sheet';

export const MAX_SLOTS = 4;

interface Props {
  exItems: ExItem[];
  setExItems: React.Dispatch<React.SetStateAction<ExItem[]>>;
  remove: (id: string) => void;
  add: (id: string) => void;
  additionalItems: ExItem[];
  className?: string;
}

export default function ExchangesSort({
  className,
  exItems,
  setExItems,
  remove,
  add,
  additionalItems,
}: Props) {
  const { t } = useCryptoLoaderData();
  const [blockHover, setBlockHover] = useState(false);

  // drag 시작 민감도(실수 터치/클릭 방지)
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  );

  const ids = useMemo(() => exItems.map((it) => it.id), [exItems]);

  const handleDragStart = () => {
    setBlockHover(true);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setBlockHover(false);
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = ids.indexOf(String(active.id));
    const newIndex = ids.indexOf(String(over.id));

    setExItems((prev) => arrayMove(prev, oldIndex, newIndex));
  };

  return (
    <div className={cn('w-full', className)}>
      <div className="relative">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          modifiers={[restrictToHorizontalAxis, restrictToParentElement]}
        >
          <SortableContext items={ids} strategy={horizontalListSortingStrategy}>
            <ul className="grid w-full grid-cols-4 gap-2 select-none t:gap-3">
              {exItems.map((item) => (
                <SortableExchange
                  key={item.id}
                  id={item.id}
                  exchange={item.exchange}
                  remove={remove}
                  blockHover={blockHover}
                />
              ))}
              {Array.from({ length: MAX_SLOTS - exItems.length }).map((_, i) => (
                <li
                  key={i}
                  className="grid aspect-square place-items-center rounded-xl border border-dashed"
                >
                  <LogoIcon className="size-6 text-muted-foreground/10" />
                </li>
              ))}
            </ul>
          </SortableContext>
          {exItems.length === 0 && (
            <p className="absolute -top-5.5 right-0 text-xs text-negative">
              {t.exchangeSettings.minimumExchanges}
            </p>
          )}
        </DndContext>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        {additionalItems.map((item, i) => (
          <Button
            key={i}
            variant="outline"
            onClick={() => add(item.exchange)}
            disabled={exItems.length >= 4}
          >
            <ExchangeIcon exchange={item.exchange} className="size-6" />
            {t.exchanges[item.exchange]}
          </Button>
        ))}
      </div>
    </div>
  );
}
