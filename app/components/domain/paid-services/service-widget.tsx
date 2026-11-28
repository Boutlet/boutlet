import { ArrowRight } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { formatUnits } from 'viem';

import { ServiceProductIcon } from '~/components/icons/service-product-icon';
import { skeletonVariants } from '~/components/ui/primitives/skeleton/skeleton.variants';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { uiLanguage, useUiLanguage } from '~/lib/i18n';
import { serviceRequest } from '~/lib/paid-services/client';
import { serviceCopy } from '~/lib/paid-services/copy';
import { getServiceContent } from '~/lib/paid-services/localization';
import { paidServicePath } from '~/lib/paid-services/paths';
import { parseServiceThumbnail } from '~/lib/paid-services/thumbnail';
import type { I18nText, ServiceDto } from '~/lib/paid-services/types';
import { outletCopy } from '~/routes/pages/outlet/outlet-copy';

type BannerMode = 'preview' | 'post';

const bannerSurface =
  '@container/service-banner block w-full min-w-0 rounded-xl border border-border-subtle bg-surface text-left text-foreground no-underline';
// Leave room for both clamped text rows and for badges and the footer to wrap
// on narrow containers. These dimensions also apply before the service arrives.
const bannerSize =
  'h-[15.75rem] @min-[24rem]/service-banner:h-56 @min-[28rem]/service-banner:h-60';

function BannerLayout({ media, children }: { media?: ReactNode; children: ReactNode }) {
  return (
    <span className={`flex w-full overflow-hidden rounded-[inherit] ${bannerSize}`}>
      {media && (
        <span className="relative w-[31%] shrink-0 self-stretch bg-neutral-soft @min-[28rem]/service-banner:w-[38%]">
          {media}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 @min-[28rem]/service-banner:gap-2 @min-[28rem]/service-banner:p-5">
        {children}
      </span>
    </span>
  );
}

function BannerSkeleton({ label }: { label: string }) {
  return (
    <span aria-busy="true" className={bannerSurface}>
      <span className="sr-only">{label}</span>
      <BannerLayout
        media={
          <span
            aria-hidden="true"
            className={skeletonVariants({ className: 'size-full', radius: 'none' })}
          />
        }
      >
        <span
          aria-hidden="true"
          className={skeletonVariants({ className: 'h-5 w-20' })}
        />
        <span
          aria-hidden="true"
          className={skeletonVariants({
            className: 'h-5 w-4/5 @min-[28rem]/service-banner:h-[1.5625rem]',
          })}
        />
        <span aria-hidden="true" className="flex items-center gap-1.5">
          <span className={skeletonVariants({ className: 'size-4', radius: 'full' })} />
          <span className={skeletonVariants({ className: 'h-3 w-16' })} />
        </span>
        <span aria-hidden="true" className="mt-1 flex flex-col gap-2">
          <span className={skeletonVariants({ className: 'h-3.5 w-full' })} />
          <span className={skeletonVariants({ className: 'h-3.5 w-3/4' })} />
        </span>
        <span aria-hidden="true" className="mt-auto flex justify-between gap-3 pt-2">
          <span className={skeletonVariants({ className: 'h-5 w-[38%] max-w-20' })} />
          <span className={skeletonVariants({ className: 'h-5 w-[42%] max-w-24' })} />
        </span>
      </BannerLayout>
    </span>
  );
}

export function serviceText(value: I18nText, locale: string) {
  return value[uiLanguage(locale)] ?? value.en ?? value.ko ?? value.ja ?? '';
}
export function servicePrice(plan: ServiceDto['plans'][number]) {
  return `${formatUnits(BigInt(plan.priceAtomic), plan.tokenDecimals)} ${plan.tokenSymbol}`;
}

export function PaidServiceBanner({
  service,
  planId,
  mode,
}: {
  service: ServiceDto;
  planId?: string;
  mode: BannerMode;
}) {
  const locale = useUiLanguage();
  const copy = serviceCopy(locale);
  const outlet = outletCopy(locale);
  const { title, description } = getServiceContent(service, locale);
  const plan =
    service.plans.find((candidate) => candidate.enabled && candidate.id === planId) ??
    service.plans.find((candidate) => candidate.enabled);
  const href = paidServicePath({ serviceId: service.id, planId: planId && plan?.id });
  const usage = mode === 'post' ? service.viewerUsage : null;
  const trials = service.trial?.enabled
    ? (usage?.trialRemaining ?? service.trial.perAccountLifetimeSuccessLimit)
    : 0;
  const thumbnail = parseServiceThumbnail(service.thumbnail);
  const [failedImage, setFailedImage] = useState<string | null>(null);

  const contents = (
    <BannerLayout
      media={
        thumbnail &&
        failedImage !== thumbnail.url && (
          <img
            src={thumbnail.url}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailedImage(thumbnail.url)}
            className="absolute inset-0 size-full object-cover object-right @min-[28rem]/service-banner:object-left"
          />
        )
      }
    >
      <span className="flex shrink-0 flex-wrap items-center gap-1.5 text-[11px] leading-4 font-medium @min-[24rem]/service-banner:flex-nowrap">
        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-purple-100 px-1.5 py-0.5 whitespace-nowrap text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
          <ServiceProductIcon aria-hidden="true" className="size-3" />
          {copy.service}
        </span>
        {trials > 0 && (
          <span className="max-w-full min-w-0 truncate rounded-md bg-brand-soft px-1.5 py-0.5 text-brand-text">
            {(usage ? outlet.freeTrialRemaining : outlet.freeTrialMaximum).replace(
              '{count}',
              String(trials),
            )}
          </span>
        )}
      </span>
      <strong className="line-clamp-2 shrink-0 text-base leading-tight font-bold tracking-tight wrap-anywhere @min-[28rem]/service-banner:text-xl">
        {title}
      </strong>
      {service.sellerName && (
        <span className="flex min-w-0 shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
          {service.sellerAvatarUrl && (
            <img
              src={service.sellerAvatarUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-4 shrink-0 rounded-full object-cover"
            />
          )}
          <span className="truncate">{service.sellerName}</span>
        </span>
      )}
      {description && (
        <span className="line-clamp-2 shrink-0 text-sm leading-relaxed wrap-anywhere text-muted-foreground">
          {description}
        </span>
      )}
      <span className="mt-auto flex shrink-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pt-2 @min-[28rem]/service-banner:flex-nowrap">
        {plan && (
          <span className="max-w-full min-w-0 truncate text-lg leading-tight font-bold tracking-tight @min-[28rem]/service-banner:text-xl">
            {formatUnits(BigInt(plan.priceAtomic), plan.tokenDecimals)}{' '}
            <span className="text-xs font-semibold">{plan.tokenSymbol}</span>
          </span>
        )}
        <span className="ml-auto inline-flex max-w-full min-w-0 items-center gap-1 text-sm font-semibold whitespace-nowrap text-brand-text @min-[28rem]/service-banner:shrink-0">
          <span className="truncate">{copy.open}</span>
          <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
        </span>
      </span>
    </BannerLayout>
  );
  if (mode === 'post' && href) {
    return (
      <Link
        to={href}
        aria-label={`${title} · ${copy.open}`}
        data-no-post-open
        className={`${bannerSurface} hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`}
        onClick={(event) => event.stopPropagation()}
      >
        {contents}
      </Link>
    );
  }
  return <span className={bannerSurface}>{contents}</span>;
}

export function PaidServiceWidget({
  serviceId,
  planId,
  mode = 'post',
  measurement = false,
}: {
  serviceId: string;
  planId?: string;
  mode?: BannerMode;
  measurement?: boolean;
}) {
  const locale = useUiLanguage();
  const viewerId = useRootLoaderData()?.user?.id;
  const copy = serviceCopy(locale);
  const ref = useRef<HTMLSpanElement>(null);
  const [loaded, setLoaded] = useState<{
    key: string;
    service?: ServiceDto;
    failed?: boolean;
  } | null>(null);
  const key = `${serviceId}:${locale}:${viewerId ?? ''}`;
  const service = loaded?.key === key ? loaded.service : null;
  const failed = loaded?.key === key && loaded.failed;
  useEffect(() => {
    if (measurement || !ref.current) return;
    const controller = new AbortController();
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        void serviceRequest<ServiceDto>(`services/${serviceId}`, {
          signal: controller.signal,
          locale,
          query: new URLSearchParams({ view: 'card' }),
        })
          .then((service) => {
            if (!controller.signal.aborted) setLoaded({ key, service, failed: !service });
          })
          .catch(() => {
            if (!controller.signal.aborted) setLoaded({ key, failed: true });
          });
      },
      { rootMargin: '300px' },
    );
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      controller.abort();
    };
  }, [serviceId, locale, measurement, key]);
  return (
    <span ref={ref} data-no-post-open className="my-3 block w-full min-w-0">
      {service ? (
        <PaidServiceBanner service={service} planId={planId} mode={mode} />
      ) : failed ? (
        <span className={bannerSurface}>
          <span
            className={`flex items-center justify-center gap-2 p-4 text-center text-sm text-muted-foreground ${bannerSize}`}
          >
            <ServiceProductIcon aria-hidden="true" className="size-4 shrink-0" />
            {copy.unavailable}
          </span>
        </span>
      ) : (
        <BannerSkeleton label={copy.loading} />
      )}
    </span>
  );
}
