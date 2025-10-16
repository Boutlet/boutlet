import { OrderBy } from '~/common/constants';
import GlobalCryptoItem from '~/components/ui/global-crypto-item';
import type { ClientAssetStat } from '~/routes/pages/markets/types/crypto';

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
