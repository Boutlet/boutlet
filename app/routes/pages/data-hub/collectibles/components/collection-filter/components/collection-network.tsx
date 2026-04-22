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

import useCollectiblesLoaderData from '../../../hooks/use-collectibles-loader-data';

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
  network: Network | null;
  setNetwork: (network: Network | null) => void;
}

export default function CollectionNetwork({ network, setNetwork }: Props) {
  const { t } = useCollectiblesLoaderData();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={(props) => (
          <Button
            variant="outline"
            {...props}
            size="icon"
            className="text-secondary-foreground"
          >
            {network === null ? (
              <LayerGroup className="size-4" />
            ) : (
              <NetworkIcon network={network} />
            )}
          </Button>
        )}
      />
      <DropdownMenuContent className="min-w-44">
        <DropdownMenuGroup>
          <DropdownMenuGroup>
            <DropdownMenuItem className="p-1" closeOnClick={true}>
              <DropdownMenuCheckboxItem
                checked={network === null}
                onCheckedChange={(checked) => checked && setNetwork(null)}
              >
                <div className="flex grow items-center justify-between">
                  {t.words.all}
                  <LayerGroup className="size-4" />
                </div>
              </DropdownMenuCheckboxItem>
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            {OPTIONS.map((option) => (
              <DropdownMenuItem key={option.value} className="p-1" closeOnClick={true}>
                <DropdownMenuCheckboxItem
                  checked={network === option.value}
                  onCheckedChange={() => setNetwork(option.value)}
                >
                  <div className="flex grow items-center justify-between">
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
