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

import { ERC8004_GROUP_OPTIONS } from '../../../data/erc8004-groups';
import useAgentsDiscoverLoaderData from '../../../hooks/use-agents-discover-loader-data';
import { useMobileAgentsFilterStore } from '../stores/mobile-agents-filter-store';

interface Props {
  className?: string;
}

export default function MobileAgentGroups({ className }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const { group, handleGroupChange } = useMobileAgentsFilterStore();
  const options = useMemo(() => {
    return ERC8004_GROUP_OPTIONS.map((o) => ({
      label: t.groups[o.label],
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
              {t.groups[group] ?? t.words.all}
            </Button>
          )}
        />
        <DrawerContent className="h-120 d:h-auto">
          <DrawerHeader>
            <DrawerTitle>{t.words.category}</DrawerTitle>
          </DrawerHeader>
          <div className="mb-4 flex flex-wrap gap-4 px-4 pb-4 d:px-6">
            <DrawerClose
              onClick={() => handleGroupChange(null)}
              render={(props) => (
                <Button variant="outline" {...props}>
                  {t.words.all}
                </Button>
              )}
            />
            {options.map((option) => (
              <DrawerClose
                key={option.value}
                onClick={() => handleGroupChange(option.value)}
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
