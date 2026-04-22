import { useMemo } from 'react';

import { OrderBy } from '~/common/constants';
import { Button } from '~/components/ui/button';
import {
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerNestedRoot,
  DrawerTitle,
  DrawerTrigger,
} from '~/components/ui/drawer';
import { useDesktopQuery } from '~/hooks/use-media-query';

import useCollectiblesLoaderData from '../../../hooks/use-collectibles-loader-data';
import { useMobileFilterStore } from '../stores/mobile-filter-store';

const OPTIONS = [
  {
    label: OrderBy.TRENDING,
    value: OrderBy.TRENDING,
  },
  {
    label: OrderBy.HIGHEST_PRICE,
    value: OrderBy.HIGHEST_PRICE,
  },
  {
    label: OrderBy.LOWEST_PRICE,
    value: OrderBy.LOWEST_PRICE,
  },
];

interface Props {
  className?: string;
}

export default function MobileCollectibleOrder({ className }: Props) {
  const { t } = useCollectiblesLoaderData();
  const { orderBy, handleOrderByChange } = useMobileFilterStore();
  const options = useMemo(() => {
    return OPTIONS.map((o) => ({ label: t.orderByEmoji[o.label], value: o.value }));
  }, [t]);

  // 미디어 쿼리에 따라 드로워 방향 변경
  const isDesktop = useDesktopQuery();

  return (
    <div className="flex items-center justify-between">
      <h5>{t.words.orderBy}</h5>
      <DrawerNestedRoot direction={isDesktop ? 'right' : 'bottom'}>
        <DrawerTrigger
          render={(props) => (
            <Button variant="outline" className={className} {...props}>
              {t.orderByEmoji[orderBy]}
            </Button>
          )}
        />
        <DrawerContent className="h-90 d:h-auto">
          <DrawerHeader>
            <DrawerTitle>{t.words.orderBy}</DrawerTitle>
          </DrawerHeader>
          <div className="mb-4 flex flex-wrap gap-4 px-4 pb-4 d:px-6">
            {options.map((option) => (
              <DrawerClose
                key={option.value}
                onClick={() => handleOrderByChange(option.value)}
                render={(props) => (
                  <Button key={option.value} variant="outline" {...props}>
                    {option.label}
                  </Button>
                )}
              />
            ))}
          </div>
        </DrawerContent>
      </DrawerNestedRoot>
    </div>
  );
}
