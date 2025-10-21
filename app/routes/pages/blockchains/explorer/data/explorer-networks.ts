import { Network } from '~/common/network';

export const NETWORKS_OPTIONS: { label: string; value: Network }[] = [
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
