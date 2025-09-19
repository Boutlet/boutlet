import { useMemo } from 'react';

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

import { CRYPTO_CATEGORY_OPTIONS } from '../../../data/crypto-categories';
import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';
import { useMobileCryptoFilterStore } from '../stores/mobile-crypto-filter-store';

interface Props {
  className?: string;
}

export default function MobileCryptoCategory({ className }: Props) {
  const { t } = useCryptoLoaderData();
  const { category, handleCategoryChange } = useMobileCryptoFilterStore();
  const options = useMemo(() => {
    return CRYPTO_CATEGORY_OPTIONS.map((o) => ({
      label: t.categories[o.label],
      value: o.value,
    }));
  }, [t]);

  // 미디어 쿼리에 따라 드로워 방향 변경
  const isDesktop = useDesktopQuery();

  return (
    <div className="flex items-center justify-between">
      <h5>{t.words.category}</h5>
      <DrawerNestedRoot direction={isDesktop ? 'right' : 'bottom'}>
        <DrawerTrigger
          render={(props) => (
            <Button variant="outline" className={className} {...props}>
              {t.categories[category] ?? t.words.all}
            </Button>
          )}
        />
        <DrawerContent className="h-120 d:h-auto">
          <DrawerHeader>
            <DrawerTitle>{t.words.categories}</DrawerTitle>
          </DrawerHeader>
          <div className="mb-4 flex flex-wrap gap-4 px-4 pb-4 d:px-6">
            <DrawerClose
              onClick={() => handleCategoryChange(null)}
              render={(props) => (
                <Button variant="outline" {...props}>
                  {t.words.all}
                </Button>
              )}
            />
            {options.map((option) => (
              <DrawerClose
                key={option.value}
                onClick={() => handleCategoryChange(option.value)}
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
