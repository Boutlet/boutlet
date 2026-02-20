import { cn } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';
import { CryptoDialog } from '~/routes/pages/markets/crypto/components/details/components/crypto-dialog';

import useAgentsDiscoverLoaderData from '../../hooks/use-agents-discover-loader-data';

interface Props {
  open: boolean;
  onClose?: () => void;
  agent?: Erc8004Agent;
  className?: string;
}

export default function AgentsDetails({
  open,
  onClose,
  agent: _agent,
  className,
}: Props) {
  const { t: _t } = useAgentsDiscoverLoaderData();

  return (
    <CryptoDialog open={open} onClose={onClose}>
      <div className={cn('@container relative h-full w-full', className)}>test</div>
    </CryptoDialog>
  );
}
