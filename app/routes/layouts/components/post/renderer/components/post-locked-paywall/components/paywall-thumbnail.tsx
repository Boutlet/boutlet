import { Blurhash } from 'react-blurhash';

import { Currency } from '~/common/config';
import { Button } from '~/components/ui/button';
// import FiatDecimalsValue from '~/components/ui/fiat-decimals-value';
import LazyImage from '~/components/ui/lazy-image';
import { useCurrency } from '~/hooks/use-currency';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { LockedPaywall } from '~/lib/api/posts/types/post.types';
import { clamp, cn, toComma } from '~/lib/utils';

import type { RenderFile } from '../../../types/post-renderer.types';

// * 결제 썸네일 카드
interface Props {
  lockedPaywall: LockedPaywall;
  thumbnail: RenderFile;
  onPayClick: () => void;
  className?: string;
}

export default function PaywallThumbnail({
  lockedPaywall,
  thumbnail,
  onPayClick,
  className,
}: Props) {
  const { t } = useRootLoaderData();
  const [currency] = useCurrency();

  const image = thumbnail.renderCache?.preview || thumbnail.renderCache?.original;
  const targetW = image.width ? clamp(image.width, 1, 720) : 720;
  const maxH = 220;
  const hasRatioMeta =
    typeof image.width === 'number' &&
    typeof image.height === 'number' &&
    image.width > 0 &&
    image.height > 0;
  const ratio = hasRatioMeta ? image.height / image.width : undefined;
  const naturalH = ratio ? targetW * ratio : undefined;
  const shouldCover = typeof naturalH === 'number' && naturalH > maxH;
  const wrapperStyle: React.CSSProperties = {
    width: '100%',
    maxWidth: '100%',
    ...(shouldCover
      ? { height: `${maxH}px` }
      : hasRatioMeta
        ? { aspectRatio: `${image.width}/${image.height}` } // modern browsers
        : {}),
  };

  // 기본 결제 옵션
  const defaultOption =
    lockedPaywall.options.find((option) => option.isDefault) ?? lockedPaywall.options[0];
  const _maxDecimals =
    Number(defaultOption.priceDisplay) < 10 ? (currency === Currency.JPY ? 2 : 1) : 0;

  return (
    <div className={cn('relative h-72 bg-card select-none', className)}>
      <div className="w-full overflow-hidden" style={wrapperStyle}>
        <LazyImage
          src={image.url}
          fallback={
            thumbnail.renderCache?.original.blurhash ? (
              <Blurhash
                hash={thumbnail.renderCache?.original.blurhash}
                width="100%"
                height="100%"
                punch={1}
              />
            ) : null
          }
          className="aspect-video"
        />
      </div>

      <div className="absolute bottom-0 left-0 flex w-full items-center justify-between gap-3 bg-background px-4 py-3 text-xs text-foreground/60 @lg:px-4.5">
        <div className="z-1">
          <h2 className="line-clamp-2 text-[17px] font-medium tracking-tight text-foreground">
            {lockedPaywall.title || t.sideBar.feed.paywall.paywalledContent}
          </h2>
          <div className="mt-0.5 flex flex-col items-baseline gap-0.5">
            <div className="flex items-baseline gap-0.75">
              <h3 className="text-[15px] font-medium text-foreground/75">
                {toComma(defaultOption.priceDisplay)}
              </h3>
              <h4 className="text-[13px] font-medium text-foreground/75">
                {defaultOption.tokenSymbol}
              </h4>
              {/* {currency !== Currency.USD && (
                <p className="ml-0.75 text-[11px] text-muted-foreground/85">
                  (
                  <FiatDecimalsValue
                    value={Number(defaultOption.priceDisplay)}
                    quote={defaultOption.tokenSymbol}
                    className="px-px text-sm text-muted-foreground/85"
                    symbolClassName="text-[11px]"
                    valueClassName="text-[13px]"
                    decimalsClassName="text-[13px]"
                    maxDecimals={maxDecimals}
                  />
                  )
                </p>
              )} */}
            </div>
          </div>
        </div>

        <div className="z-1">
          <Button
            variant="primary"
            className="gap-1.5 bg-foreground/90! text-[14px] text-background hover:bg-foreground! @lg:h-10 @lg:px-5.25 @lg:text-[14.5px]"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onPayClick();
            }}
          >
            {t.sideBar.feed.paywall.payToUnlock}
          </Button>
        </div>
      </div>

      {lockedPaywall.description && (
        <div className="absolute top-2 left-0 mx-2 w-[calc(100%-16px)] rounded-lg bg-card/45 px-2.5 py-2 text-[13px] text-foreground/80 shadow-sm dark:shadow-none">
          <p className="line-clamp-2">{lockedPaywall.description}</p>
        </div>
      )}
    </div>
  );
}
