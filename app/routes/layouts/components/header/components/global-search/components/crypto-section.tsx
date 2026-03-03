import { OrderBy } from '~/common/constants';
import GlobalCryptoItem from '~/components/global/global-crypto-item';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-assets.type';

interface Props {
  title: string;
  cryptoAssets: CryptoAsset[];
  orderBy: OrderBy;
  onClose: () => void;
}

export default function CryptoSection({ title, cryptoAssets, orderBy, onClose }: Props) {
  return (
    <section className="pb-5">
      <h2 className="mb-3 text-lg font-medium">{title}</h2>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {cryptoAssets.map((crypto, i) => (
          <GlobalCryptoItem key={i} orderBy={orderBy} crypto={crypto} onClick={onClose} />
        ))}
      </div>
    </section>
  );
}
