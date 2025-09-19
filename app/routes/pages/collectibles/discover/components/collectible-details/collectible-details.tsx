/* eslint-disable jsx-a11y/interactive-supports-focus */
/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { XIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BsFullscreen } from 'react-icons/bs';

import { CollectibleType, DataSource } from '~/common/constants';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import LazyIframe from '~/components/ui/lazy-iframe';
import LazyImage from '~/components/ui/lazy-image';
import LazyVideo from '~/components/ui/lazy-video';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import { bts, cn, formatQuery } from '~/lib/utils';
import type { loader as activitiesLoader } from '~/routes/apis/collectibles/activity-list';
import type { loader as collectionLoader } from '~/routes/apis/collectibles/collection';

import type {
  ClientActivity,
  ClientCollectible,
  ClientCollection,
} from '../../../types/discover';
import useDiscoverLoaderData from '../../hooks/use-discover-loader-data';
import CollectibleDetailsActivities from './components/collectible-details-activities';
import CollectibleDetailsHeader from './components/collectible-details-header';
import CollectibleDetailsInfo from './components/collectible-details-info';
import CollectibleDetailsPrice from './components/collectible-details-price';

interface Props {
  collectible?: ClientCollectible & {
    collection?: {
      avatar?: string;
      name?: string;
      links?: { name: string; link: string }[];
    };
  };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function CollectibleDetails({ collectible, open, onOpenChange }: Props) {
  const { t } = useDiscoverLoaderData();
  const [fullscreen, setFullscreen] = useState(false);
  const Content = useMemo(() => {
    if (!collectible) return null;
    const objectFitClass = fullscreen ? 'object-contain' : 'object-cover';
    // Ordinals inscription인 경우
    if (collectible.type === CollectibleType.ORDINALS) {
      const content = collectible.contents.find(
        (c) => c.dataSource === DataSource.ORDINALS,
      );
      switch (content.contentType) {
        case 'image/webp':
        case 'image/png':
        case 'image/jpg':
        case 'image/jpeg':
        case 'image/jpeg;charset=utf-8':
        case 'image/avif':
        case 'image/gif':
          return (
            <LazyImage
              src={`/content/${collectible.itemId}`}
              alt={collectible.itemId}
              className={cn('h-full w-full object-center select-none', objectFitClass)}
            />
          );
        case 'video/webm':
        case 'video/mp4':
          return (
            <LazyVideo
              src={`/content/${collectible.itemId}`}
              className={cn('h-full w-full object-center select-none', objectFitClass)}
            />
          );
        case 'image/svg+xml':
        case 'text/html;charset=utf-8':
        case 'text/html':
        default:
          return (
            <LazyIframe
              src={`https://ordiscan.com/content/${collectible.itemId}`}
              className={cn('h-full w-full object-center select-none', objectFitClass)}
            />
          );
      }
    }
    // NFT인 경우
    const image = fullscreen
      ? (collectible.contents[0].xLargeImage ??
        collectible.contents[0].largeImage ??
        collectible.contents[0].image)
      : (collectible.contents[0].largeImage ??
        collectible.contents[0].mediumImage ??
        collectible.contents[0].image);
    return (
      <LazyImage
        src={image}
        alt={collectible.name}
        className={cn('h-full w-full object-center select-none', objectFitClass)}
      />
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collectible, fullscreen]);

  const handleDialogOpenChange = (nextOpen: boolean) => {
    if (fullscreen) {
      // 전체화면 모드일 때는 dialog 닫기 대신 fullscreen 해제
      setFullscreen(false);
    } else {
      // 일반 모드일 때만 부모 콜백 호출
      onOpenChange(nextOpen);
    }
  };

  // 컬렉션 정보
  const [collection, setCollection] = useState<ClientCollection>();
  const { fetcher: collectionFetcher, isLoading: isCollectionLoading } = useEasyFetcher<
    typeof collectionLoader
  >((data) => {
    if (data.message) return console.error(data.message);
    setCollection(data);
  });
  const fetchCollection = () => {
    if (!collectible) return;
    collectionFetcher.load(
      `/api/collectibles/collections/${bts((collectible.collection as any)._id)}`,
    );
  };

  // 활동내역
  const [activities, setActivities] = useState<ClientActivity[]>([]);
  const [activitiesCursor, setActivitiesCursor] = useState<string | null>(null);
  const { fetcher: activitiesFetcher, isLoading: isActivitiesLoading } = useEasyFetcher<
    typeof activitiesLoader
  >((data) => {
    if (data.message) return console.error(data.message);
    if (data.items?.length > 0) {
      setActivities((prev) => [...prev, ...data.items]);
      setActivitiesCursor(data.cursor || null);
    } else {
      setActivitiesCursor(null);
    }
  });
  const fetchActivities = (isMore?: boolean) => {
    if (!collectible) return;
    if (isMore && !activitiesCursor) return;
    const query = formatQuery({
      collection: bts((collectible.collection as any)._id),
      itemId: collectible.itemId,
      ...(activitiesCursor && { cursor: activitiesCursor }),
    });
    activitiesFetcher.load(`/api/collectibles/activities?${query}`);
  };

  // 마지막 판매가
  const [lastSalePrice, setLastSalePrice] = useState<{
    price: number | null;
    quote: string | null;
  }>(null);
  useEffect(() => {
    if (collectible && activities.length > 0) {
      const lastSaleActivity = activities.find((a) => a.type === 'sale');
      if (lastSaleActivity) {
        setLastSalePrice({
          price: lastSaleActivity.price,
          quote: lastSaleActivity.quote,
        });
      } else {
        setLastSalePrice({
          price: collectible.markets[0]?.lastSalePrice || null,
          quote: collectible.markets[0]?.lastSaleQuote || null,
        });
      }
    } else if (collectible) {
      setLastSalePrice({
        price: collectible.markets[0]?.lastSalePrice || null,
        quote: collectible.markets[0]?.lastSaleQuote || null,
      });
    }
  }, [collectible, activities]);

  // 초기화 fetch
  useEffect(() => {
    setActivities([]);
    setActivitiesCursor(null);
    setLastSalePrice({ price: null, quote: null });
    fetchCollection();
    fetchActivities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collectible]);
  useEffect(() => {
    if (!open) {
      setActivities([]);
      setActivitiesCursor(null);
      setLastSalePrice({ price: null, quote: null });
    }
  }, [open]);

  // ? Debug
  useEffect(() => {
    // console.log('collectible', collectible);
    // console.log('collection', collection);
    // console.log('activities', activities);
  }, [collectible, collection]);

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent
        className={cn(
          'h-full max-h-[calc(100vh-4rem)] w-full px-2 d:max-w-[1216px]! sm:max-w-[calc(100vw-4rem)]',
        )}
      >
        <div className="scroll-stable grid h-full grid-cols-2 gap-12 overflow-y-auto px-4">
          {/* 이미지 컨테이너 */}
          <div className="sticky top-0 flex max-h-[calc(100vh-8rem)] items-center pl-4 transition-[scale] duration-200 ease-in-out hover:scale-[1.02]">
            <div
              className="group relative flex aspect-square h-auto w-full items-center justify-center overflow-hidden rounded-xl outline-none"
              onClick={() => setFullscreen(true)}
            >
              {Content}
              <Button
                onClick={() => setFullscreen(true)}
                variant="ghost"
                size="icon-lg"
                className="absolute top-2 right-2 text-muted-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-60"
              >
                <BsFullscreen />
              </Button>
            </div>
          </div>

          {/* 컬렉티블 상세 내용 컨테이너 */}
          <div className="flex flex-col gap-12 pt-4 pr-2">
            {/* 컬렉션 제목, 컬렉티블 이름, 링크 */}
            <CollectibleDetailsHeader collectible={collectible} />
            {/* 가격 */}
            <CollectibleDetailsPrice
              isLoading={isCollectionLoading || isActivitiesLoading}
              collectible={collectible}
              collection={collection}
              lastSalePrice={lastSalePrice}
            />

            {/* 상세정보와 활동내역 탭 */}
            <Tabs defaultValue="details" className="sticky top-0">
              <TabsList>
                <TabsTrigger value="details">{t.details.details}</TabsTrigger>
                <TabsTrigger value="activities">{t.details.activities}</TabsTrigger>
              </TabsList>
              <BlurFadeIn>
                <TabsContent value="details" className="pb-8" key="details">
                  <BlurFadeInContent>
                    <CollectibleDetailsInfo
                      isLoading={isCollectionLoading}
                      collectible={collectible}
                      collection={collection}
                    />
                  </BlurFadeInContent>
                </TabsContent>
                <TabsContent value="activities" className="pb-8" key="activities">
                  <BlurFadeInContent>
                    <CollectibleDetailsActivities
                      isLoading={isActivitiesLoading}
                      activities={activities}
                      fetchActivities={fetchActivities}
                      activitiesCursor={activitiesCursor}
                    />
                  </BlurFadeInContent>
                </TabsContent>
              </BlurFadeIn>
            </Tabs>
          </div>
        </div>
        <Dialog open={fullscreen} onOpenChange={setFullscreen}>
          <DialogContent className="fixed top-0! left-0! translate-0! border-none! duration-75">
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setFullscreen(false);
                }
              }}
              className="fixed inset-0 z-100 flex h-dvh w-dvw items-center justify-center bg-black/90"
              onClick={() => {
                setFullscreen(false);
              }}
            >
              <Button
                className="absolute top-4 right-4 text-muted-foreground hover:bg-muted-foreground/60"
                variant="ghost"
                size="icon-lg"
              >
                <XIcon />
                <span className="sr-only">Close</span>
              </Button>
              <div className="h-full" onClick={(e) => e.stopPropagation()}>
                {Content}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
