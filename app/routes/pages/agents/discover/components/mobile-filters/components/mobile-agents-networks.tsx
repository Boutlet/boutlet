import { useMemo } from 'react';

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

import { NETWORKS_OPTIONS } from '../../../data/erc8004-networks';
import useAgentsDiscoverLoaderData from '../../../hooks/use-agents-discover-loader-data';
import { useMobileAgentsFilterStore } from '../stores/mobile-agents-filter-store';

interface Props {
  className?: string;
}

export default function MobileAgentsNetworks({ className }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const { networks, handleNetworksChange } = useMobileAgentsFilterStore();
  const options = useMemo(() => {
    return NETWORKS_OPTIONS.map((o) => ({ label: t.networks[o.label], value: o.value }));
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
        <DrawerContent className="h-120 d:h-auto">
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
