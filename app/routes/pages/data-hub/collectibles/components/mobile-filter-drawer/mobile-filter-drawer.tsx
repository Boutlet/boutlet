import { useEffect } from 'react';
import { LuListFilter } from 'react-icons/lu';

import { OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';
import { Button } from '~/components/ui/button';
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '~/components/ui/drawer';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useQueries from '~/hooks/use-queries';

import useCollectiblesLoaderData from '../../hooks/use-collectibles-loader-data';
import MobileCollectibleNetworks from './components/mobile-collectible-networks';
import MobileCollectibleOrder from './components/mobile-collectible-order';
import { useMobileFilterStore } from './stores/mobile-filter-store';

export const MobileFilterDrawer = () => {
  const { t } = useCollectiblesLoaderData();
  const {
    open,
    handleOpenChange,
    orderBy,
    handleOrderByChange,
    keyword,
    handleKeywordChange,
    networks,
    handleNetworksChange,
  } = useMobileFilterStore();
  const [queries, setQueries] = useQueries<{
    orderBy?: OrderBy;
    keyword?: string;
    networks?: Network[];
  }>();

  // 열기 시 초기화
  useEffect(() => {
    if (open) {
      handleOrderByChange(
        queries.orderBy
          ? (decodeURIComponent(queries.orderBy) as OrderBy)
          : OrderBy.TRENDING,
      );
      handleKeywordChange(queries.keyword ? decodeURIComponent(queries.keyword) : '');
      const qNetworks: Network[] = [];
      if (queries.networks) {
        if (Array.isArray(queries.networks)) {
          qNetworks.push(...(queries.networks as Network[]));
        } else {
          qNetworks.push(queries.networks as Network);
        }
      }
      handleNetworksChange(qNetworks);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // 필터 적용
  const applyFilters = () => {
    setQueries((params) => {
      if (params.get('orderBy') !== orderBy) {
        params.set('orderBy', orderBy);
      }
      if (params.get('keyword') !== keyword) {
        params.set('keyword', keyword);
      }
      if (!keyword) {
        params.delete('keyword');
      }
      // 네트워크는 1개만 지정 가능하도록
      if (networks) {
        params.delete('networks');
        if (networks.length > 0) {
          networks.forEach((n) => params.append('networks', n));
        }
      }
      return params;
    });
    handleOpenChange(false);
  };

  // 미디어 쿼리에 따라 드로워 방향 변경
  const isDesktop = useDesktopQuery();

  return (
    <Drawer
      open={open}
      onOpenChange={handleOpenChange}
      direction={isDesktop ? 'right' : 'bottom'}
    >
      <DrawerContent className="h-90 d:h-auto">
        <DrawerHeader>
          <DrawerTitle>{t.words.filters}</DrawerTitle>
        </DrawerHeader>
        <div className="mb-4 space-y-4 px-4 d:px-6">
          <MobileCollectibleOrder />
          <MobileCollectibleNetworks />
        </div>
        <DrawerFooter className="flex gap-2">
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => handleOpenChange(false)}
            >
              {t.words.cancel}
            </Button>
            <Button variant="primary" className="flex-1" onClick={applyFilters}>
              {t.words.apply}
            </Button>
          </div>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
};

export const MobileFilterButton = () => {
  const { open, handleOpenChange } = useMobileFilterStore();

  return (
    <Button variant="outline" size="icon" onClick={() => handleOpenChange(!open)}>
      <LuListFilter />
    </Button>
  );
};
