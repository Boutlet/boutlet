import { useMemo } from 'react';

import { Network } from '~/common/network';
import LayerGroup from '~/components/svg/layer-group.svg?react';
import { Button } from '~/components/ui/button';
import {
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerNestedRoot,
  DrawerTitle,
  DrawerTrigger,
} from '~/components/ui/drawer';
import NetworkIcon from '~/components/ui/network-icon';
import { useDesktopQuery } from '~/hooks/use-media-query';

import useCollectiblesLoaderData from '../../../hooks/use-collectibles-loader-data';
import { useMobileFilterStore } from '../stores/mobile-filter-store';

const OPTIONS: { label: string; value: Network }[] = [
  {
    label: Network.BITCOIN,
    value: Network.BITCOIN,
  },
  {
    label: Network.ETHEREUM,
    value: Network.ETHEREUM,
  },
  {
    label: Network.BASE,
    value: Network.BASE,
  },
];

interface Props {
  className?: string;
}

export default function MobileCollectibleNetworks({ className }: Props) {
  const { t } = useCollectiblesLoaderData();
  const { networks, handleNetworksChange } = useMobileFilterStore();
  const options = useMemo(() => {
    return OPTIONS.map((o) => ({ label: t.networks[o.label], value: o.value }));
  }, [t]);

  // 미디어 쿼리에 따라 드로워 방향 변경
  const isDesktop = useDesktopQuery();

  return (
    <div className="flex items-center justify-between">
      <h5>{t.words.networks}</h5>
      <DrawerNestedRoot direction={isDesktop ? 'right' : 'bottom'}>
        <DrawerTrigger
          render={(props) => (
            <Button variant="outline" className={className} {...props}>
              {!networks || networks.length === 0 ? (
                <LayerGroup className="size-4" />
              ) : (
                <NetworkIcon network={networks[0]} />
              )}
              {!networks || networks.length === 0 ? t.words.all : t.networks[networks[0]]}
            </Button>
          )}
        />
        <DrawerContent className="h-90 d:h-auto">
          <DrawerHeader>
            <DrawerTitle>{t.words.networks}</DrawerTitle>
          </DrawerHeader>
          <div className="mb-4 flex flex-wrap gap-4 px-4 pb-4 d:px-6">
            <DrawerClose
              onClick={() => handleNetworksChange([])}
              render={(props) => (
                <Button variant="outline" {...props}>
                  <LayerGroup className="size-4" />
                  {t.words.all}
                </Button>
              )}
            />
            {options.map((option) => (
              <DrawerClose
                key={option.value}
                onClick={() => handleNetworksChange([option.value])}
                render={(props) => (
                  <Button key={option.value} variant="outline" {...props}>
                    <NetworkIcon network={option.value} />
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
