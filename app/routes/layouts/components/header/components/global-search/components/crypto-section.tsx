import { OrderBy } from '~/common/constants';
import type { ClientAssetStat } from '~/common/types/client-data.types';
import GlobalCryptoItem from '~/components/global/global-crypto-item';

interface Props {
  title: string;
  assetStats: ClientAssetStat[];
  orderBy: OrderBy;
  onClose: () => void;
}

export default function CryptoSection({ title, assetStats, orderBy, onClose }: Props) {
  return (
    <section className="pb-5">
      <h2 className="mb-3 text-lg font-medium">{title}</h2>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {assetStats.map((assetStat, i) => (
          <GlobalCryptoItem
            key={i}
            orderBy={orderBy}
            asset={assetStat.asset}
            assetStat={assetStat}
            onClick={onClose}
          />
        ))}
      </div>
    </section>
  );
}
