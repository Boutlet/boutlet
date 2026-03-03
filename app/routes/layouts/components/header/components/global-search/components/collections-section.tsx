import { GlobalCollectionItem } from '~/components/global/global-collection-item';
import type { Collection } from '~/lib/warehouse/types/collectibles/warehouse-collections.types';

interface Props {
  title: string;
  collections: Collection[];
  onClose: () => void;
}

export default function CollectionsSection({ title, collections, onClose }: Props) {
  return (
    <section className="pb-5">
      <h2 className="mb-3 text-lg font-medium">{title}</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {collections.map((collection, i) => (
          <GlobalCollectionItem key={i} collection={collection} onClick={onClose} />
        ))}
      </div>
    </section>
  );
}
