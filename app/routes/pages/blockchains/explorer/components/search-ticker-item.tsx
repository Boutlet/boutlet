import type { Network } from '~/common/network';
import NetworkIcon from '~/components/ui/network-icon';

import useExplorerLoaderData from '../hooks/use-explorer-loader-data';

interface Props {
  network: Network;
}

export default function SearchTickerItem({ network }: Props) {
  const { t } = useExplorerLoaderData();

  return (
    <div className="flex h-8 items-center gap-1.5 @lg:h-9 @lg:gap-2">
      <NetworkIcon
        network={network}
        className={`size-5 shrink-0 @lg:size-6 text-${network === 'base' ? 'base-net' : network}`}
      />
      <p className="text-base font-medium text-foreground/70 @lg:text-lg">
        {t.networks[network]}
      </p>
    </div>
  );
}
