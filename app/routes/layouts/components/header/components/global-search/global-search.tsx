import { FiSearch } from 'react-icons/fi';

import { Button } from '~/components/ui/button';
import { LikeInput } from '~/components/ui/input';
import { Kbd } from '~/components/ui/kbd';
import { useMobileQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useGlobalSearchStore } from '~/stores/use-global-search-store';

import GlobalSearchDialog from './global-search-dialog';
import MobileGlobalSearchDialog from './mobile-global-search-dialog';

export default function GlobalSearch() {
  const { t } = useRootLoaderData();
  const { open, handleOpenChange } = useGlobalSearchStore();

  const isMobile = useMobileQuery();

  return (
    <>
      {/* 모바일 트리거 */}
      <Button
        variant="ghost"
        size="icon-lg"
        onClick={() => handleOpenChange(true)}
        className="flex h-9 w-9 t:hidden"
      >
        <FiSearch className="w-4" />
      </Button>

      {/* 데스크탑 트리거 */}
      <LikeInput
        placeholder={t.header.global.search}
        placeholderClassName="text-foreground/70"
        onClick={() => handleOpenChange(true)}
        leadingIcon={<FiSearch className="h-4 w-4 text-muted-foreground" />}
        trailingIcon={<Kbd className="text-foreground">/</Kbd>}
        className="hidden w-58 t:flex @2xl:w-64"
      />

      {/* 다이얼로그 */}
      {isMobile ? (
        <MobileGlobalSearchDialog open={open} onOpenChange={handleOpenChange} />
      ) : (
        <GlobalSearchDialog open={open} onOpenChange={handleOpenChange} />
      )}
    </>
  );
}
