import { memo } from 'react';

import { Avatar } from '~/components/ui/avatar';
import { Skeleton } from '~/components/ui/skeleton';
import { toComma } from '~/lib/utils';
import { useCollectionRankingStore } from '~/stores/use-collection-ranking-store';

import type { ClientCollection } from '../../types/collections';

interface StatItemProps {
  label: string;
  value: React.ReactNode;
  isLoading: boolean;
}

const StatItem = ({ label, value, isLoading }: StatItemProps) => (
  <div>
    <dt className="text-end text-lg">{label}</dt>
    <dd className="text-2xl font-semibold">
      {isLoading ? <Skeleton className="h-9 w-30" /> : value}
    </dd>
  </div>
);

interface StatsProps {
  collectionDetail: ClientCollection;

  isLoading: boolean;
}

const Stats = ({ collectionDetail, isLoading }: StatsProps) => {
  const stats = collectionDetail?.stats[0];

  const floorPrice = `$ ${toComma(stats?.floorPriceUsd || 0, 2)}`;
  const volume = `$ ${toComma(stats?.volume30dUsd || 0, 2)}`;
  const sales = stats?.sales30d.toLocaleString();
  const assets = stats?.assets.toLocaleString();

  return (
    <section>
      <dl className="flex justify-between">
        <StatItem label="최저 판매가" value={floorPrice} isLoading={isLoading} />
        <StatItem label="거래 금액" value={volume} isLoading={isLoading} />
        <StatItem label="판매" value={sales} isLoading={isLoading} />
        <StatItem label="아이템" value={assets} isLoading={isLoading} />
      </dl>
    </section>
  );
};

interface RankingCollectionsDetailProps {
  collections: ClientCollection[];
}

const RankingCollectionsDetail = memo<RankingCollectionsDetailProps>(
  ({ collections }) => {
    const isLoading = collections.length === 0;
    const { rowSelection } = useCollectionRankingStore();
    const collectionDetail = collections[Object.keys(rowSelection)[0]];

    return (
      <section aria-label="컬렉션 상세 정보">
        <div className="mb-10 flex items-center gap-2 p-2">
          <Avatar
            className="size-40 rounded-md"
            src={collectionDetail?.avatar}
            alt={collectionDetail?.name}
            fallback={collectionDetail?.name.substring(0, 2).toUpperCase()}
          />
          {isLoading ? (
            <Skeleton className="h-9 w-1/3" />
          ) : (
            <h1 className="font text-3xl">{collectionDetail?.name}</h1>
          )}
        </div>

        <div className="px-10">
          <Stats collectionDetail={collectionDetail!} isLoading={isLoading} />
        </div>
      </section>
    );
  },
);

RankingCollectionsDetail.displayName = 'RankingCollectionsDetail';

export default RankingCollectionsDetail;
