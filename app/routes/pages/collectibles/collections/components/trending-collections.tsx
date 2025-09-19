import { ChevronLeft, ChevronRight } from 'lucide-react';
import { memo } from 'react';
import { useLoaderData } from 'react-router';
import { Autoplay } from 'swiper/modules';
import { Swiper, SwiperSlide, useSwiper } from 'swiper/react';

import LazyImage from '~/components/ui/lazy-image';
import { cn } from '~/lib/utils';

import type { ClientCollection } from '../../types/collections';
import type { loader } from '../collections';

const slideClasses = {
  base: 'mr-[20px] overflow-hidden rounded-lg border-1 hover:border-primary shadow-md !h-[330px]',
  responsive: {
    threeItems: '@3xl:basis-[calc((100%-40px)/3)]',
    fiveItems: '@6xl:basis-[calc((100%-80px)/5)]',
  },
} as const;

const navigationButtonClasses = {
  base: 'absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-background/80 opacity-0 shadow-lg transition-all hover:bg-background group-hover/navigation:opacity-100',
  left: 'left-2',
  right: 'right-2',
} as const;

const CollectionCard = ({ collection }: { collection: ClientCollection }) => (
  <div className="group flex h-full flex-col">
    <div className="h-2/3 overflow-hidden object-cover">
      <LazyImage
        src={collection.avatar}
        alt={collection.name}
        className="transition-all group-hover:scale-110"
      />
    </div>
    <div className="flex h-1/3 flex-col space-y-2 p-3">
      <p className="truncate font-semibold text-foreground">{collection.name}</p>
      <p className="line-clamp-3 text-sm text-foreground/50">{collection.description}</p>
    </div>
  </div>
);

const CustomNavigation = () => {
  const swiper = useSwiper();

  return (
    <>
      <button
        onClick={() => swiper.slidePrev()}
        className={cn(navigationButtonClasses.base, navigationButtonClasses.left)}
        aria-label="이전 슬라이드"
      >
        <ChevronLeft className="h-6 w-6" />
      </button>
      <button
        onClick={() => swiper.slideNext()}
        className={cn(navigationButtonClasses.base, navigationButtonClasses.right)}
        aria-label="다음 슬라이드"
      >
        <ChevronRight className="h-6 w-6" />
      </button>
    </>
  );
};

export const TrendingCollections = memo(function TrendingCollections() {
  const { trendingCollections } = useLoaderData<typeof loader>();

  return (
    <div className="space-y-5 p-5 select-none">
      <h2 className="text-2xl font-bold">트렌딩 컬렉션</h2>

      <Swiper
        slidesPerView="auto"
        className="group/navigation @container h-[335px]"
        modules={[Autoplay]}
        loop={true}
        autoplay={{
          delay: 3000,
          pauseOnMouseEnter: true,
        }}
      >
        <CustomNavigation />
        {(trendingCollections as any).map((collection) => (
          <SwiperSlide
            className={cn(
              slideClasses.base,
              slideClasses.responsive.threeItems,
              slideClasses.responsive.fiveItems,
            )}
            key={collection.id}
          >
            <CollectionCard collection={collection} />
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
});

TrendingCollections.displayName = 'TrendingCollections';
