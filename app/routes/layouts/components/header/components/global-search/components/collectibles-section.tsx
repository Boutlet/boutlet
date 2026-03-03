import type { OrderBy } from '~/common/constants';
import { GlobalCollectibleItem } from '~/components/global/global-collectible-item';
import type { Collectible } from '~/lib/warehouse/types/collectibles/warehouse-collectibles.types';

interface Props {
  title: string;
  collectibles: Collectible[];
  orderBy: OrderBy;
  onClose: () => void;
}

export default function CollectiblesSection({
  title,
  collectibles,
  orderBy,
  onClose,
}: Props) {
  return (
    <section className="pb-5">
      <h2 className="mb-3 text-lg font-medium">{title}</h2>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {collectibles.map((collectible, i) => (
          <GlobalCollectibleItem
            key={i}
            orderBy={orderBy}
            collectible={collectible}
            onClick={onClose}
          />
        ))}
      </div>
    </section>
  );
}
