import { useEffect, useState } from 'react';

import { Network } from '~/common/network';
import LayerGroup from '~/components/svg/layer-group.svg?react';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import NetworkIcon from '~/components/ui/network-icon';
import useQueries from '~/hooks/use-queries';
import { cn } from '~/lib/utils';

import { NETWORKS_OPTIONS } from '../../data/explorer-networks';
import useExplorerLoaderData from '../../hooks/use-explorer-loader-data';

interface Props {
  className?: string;
}

export default function ExplorerNetwork({ className }: Props) {
  const { t } = useExplorerLoaderData();
  const [queries, setQueries] = useQueries<{ networks?: Network[] }>();
  const [selected, setSelected] = useState<Network[]>(() => {
    if (!queries.networks) return [];
    return Array.isArray(queries.networks) ? queries.networks : [queries.networks];
  });
  const isAll = selected.length === 0;
  const toggleOption = (value: Network) => {
    setSelected((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [value],
    );
  };

  useEffect(() => {
    setQueries((params) => {
      params.delete('networks');
      selected.forEach((n) => params.append('networks', n));
      return params;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  useEffect(() => {
    if (!queries.networks || queries.networks.length === 0) setSelected([]);
    if (Array.isArray(queries.networks)) {
      setSelected(queries.networks);
    } else if (queries.networks) {
      setSelected([queries.networks]);
    }
  }, [queries]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={(props) => (
          <Button
            variant="outline"
            {...props}
            size="icon"
            className={cn('text-secondary-foreground', className)}
          >
            {selected.length === 0 ? (
              <LayerGroup className="size-4" />
            ) : (
              <NetworkIcon network={selected[0]} />
            )}
          </Button>
        )}
      />
      <DropdownMenuContent
        className="min-w-[11rem]"
        align="end"
        side="left"
        sideOffset={8}
      >
        <DropdownMenuGroup>
          <DropdownMenuGroup>
            <DropdownMenuItem className="p-1" closeOnClick={true}>
              <DropdownMenuCheckboxItem
                checked={isAll}
                onCheckedChange={(checked) => checked && setSelected([])}
              >
                <div className="flex grow-1 items-center justify-between">
                  {t.words.all}
                  <LayerGroup className="size-4" />
                </div>
              </DropdownMenuCheckboxItem>
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            {NETWORKS_OPTIONS.map((option) => (
              <DropdownMenuItem key={option.value} className="p-1" closeOnClick={true}>
                <DropdownMenuCheckboxItem
                  checked={selected.includes(option.value)}
                  onCheckedChange={() => toggleOption(option.value)}
                >
                  <div className="flex grow-1 items-center justify-between">
                    {t.networks[option.label]}
                    <NetworkIcon network={option.value} />
                  </div>
                </DropdownMenuCheckboxItem>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
