import { BookOpen, Check, LockKeyhole, ShoppingBag } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import {
  formatPaywallAmount,
  paywallReaderCopy,
} from '~/components/domain/post/paywall/paywall-reader-copy';
import { PaywallStructureArtwork } from '~/components/domain/post/paywall/paywall-structure-artwork';
import { PostIcon, ServiceProductIcon } from '~/components/icons';
import { getTimeAgo } from '~/lib/date';
import { formatCount } from '~/lib/numbers/format-count';
import {
  type OutletKind,
  type OutletProduct,
  outletProductKey,
  type OutletSection,
} from '~/lib/outlet/outlet.types';
import { paidServicePath } from '~/lib/paid-services/paths';
import { getPaywallPostPath } from '~/lib/posts/paywall-anchor';

import { type OutletCopy, outletCopy } from './outlet-copy';
import { OutletFavoriteButton } from './outlet-favorite-button';

export const outletProductGridClassName =
  'grid grid-cols-1 items-stretch gap-3 @min-[480px]:grid-cols-2 @min-[720px]:grid-cols-3 @min-[1000px]:grid-cols-4 @min-[1280px]:gap-4';

function productHref(product: OutletProduct, language: string, library: boolean) {
  if (product.kind === 'service') {
    const { available, id, planId, orderId } = product.service;
    if (orderId && (library || !available))
      return `/outlet/purchases/services/${encodeURIComponent(orderId)}`;
    return available ? paidServicePath({ serviceId: id, planId }) : null;
  }
  if (!product.post || !product.section.key || product.section.status === 'unavailable')
    return null;
  return getPaywallPostPath({
    postId: product.post.id,
    paywallKey: product.section.key,
    language,
    localization: product.post.localization,
  });
}

function SectionState({
  section,
  language,
  copy,
}: {
  section: OutletSection;
  language: string;
  copy: OutletCopy;
}) {
  if (section.status === 'selling' && !section.canRead && section.inventory)
    return (
      <span className="ml-auto text-right text-xs text-muted-foreground">
        {paywallReaderCopy(language).inventoryAvailable.replace(
          '{count}',
          String(section.inventory.available),
        )}
      </span>
    );
  if (section.isPurchased) return <PurchasedBadge copy={copy} />;
  if (section.canRead)
    return <span className="text-xs text-brand-text">{copy.readable}</span>;
  return null;
}

function PurchasedBadge({ copy }: { copy: OutletCopy }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-brand-text">
      <Check className="size-3" aria-hidden="true" />
      {copy.purchased}
    </span>
  );
}

type CardOffer = {
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  priceDisplay: string | null;
  tokenSymbol: string | null;
};

function OutletCardView({
  id,
  kind,
  href,
  language,
  offer,
  trialLabel,
  category,
  statusLabel,
  artwork,
  priceState,
  notice,
  children,
  footer,
  actions,
}: {
  id: string;
  kind: OutletKind;
  href: string | null;
  language: string;
  offer: CardOffer;
  trialLabel?: string;
  category?: string;
  statusLabel?: string;
  artwork?: ReactNode;
  priceState?: ReactNode;
  notice?: string;
  children?: ReactNode;
  footer?: ReactNode;
  actions?: ReactNode;
}) {
  const copy = outletCopy(language);
  const service = kind === 'service';
  const { title, thumbnailUrl } = offer;
  const TypeIcon = service ? ServiceProductIcon : LockKeyhole;
  const FallbackIcon = service ? ServiceProductIcon : BookOpen;
  const typeLabel = service ? copy.paidService : copy.paidSection;
  const price =
    offer.priceDisplay == null ? null : formatPaywallAmount(offer.priceDisplay);
  const content: ReactNode = (
    <>
      <div
        className="relative flex aspect-[2.6] max-h-36 shrink-0 items-center justify-center overflow-hidden bg-neutral-soft/60 text-muted-foreground"
        aria-hidden="true"
      >
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        ) : (
          (artwork ?? <FallbackIcon className="size-12 opacity-30" strokeWidth={1} />)
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
          <span
            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 ${
              service
                ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300'
                : 'bg-brand-soft text-brand-text'
            }`}
          >
            <TypeIcon className="size-3" aria-hidden="true" />
            {typeLabel}
          </span>
          {trialLabel && (
            <span className="rounded-md bg-brand-soft px-1.5 py-0.5 whitespace-nowrap text-brand-text">
              {trialLabel}
            </span>
          )}
          {category && <span>{category}</span>}
          {statusLabel && (
            <span className="rounded-md bg-neutral-soft px-1.5 py-0.5">
              {statusLabel}
            </span>
          )}
        </div>
        <h2 className="line-clamp-2 text-sm leading-5 font-semibold wrap-anywhere">
          {title}
        </h2>
        {offer.description && (
          <p className="line-clamp-1 text-xs leading-4 text-muted-foreground">
            {offer.description}
          </p>
        )}
        <div className="mt-auto space-y-2 pt-1">
          {notice && <p className="text-xs text-muted-foreground">{notice}</p>}
          <div className="flex min-h-7 items-center justify-between gap-2">
            {price !== null && (
              <p className="min-w-0 text-lg font-bold tracking-tight wrap-anywhere tabular-nums">
                {price}{' '}
                <span className="text-xs font-medium tracking-normal text-muted-foreground">
                  {offer.tokenSymbol}
                </span>
              </p>
            )}
            {priceState}
          </div>
          {children}
        </div>
      </div>
    </>
  );
  return (
    <article
      data-list-item-id={outletProductKey({ id, kind })}
      className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface"
    >
      {href ? (
        <Link
          to={href}
          className="flex flex-1 flex-col rounded-t-xl outline-offset-[-3px] focus-visible:outline-2 focus-visible:outline-brand-ring"
          aria-label={`${typeLabel} · ${title}${trialLabel ? ` · ${trialLabel}` : ''}${price !== null ? ` · ${price} ${offer.tokenSymbol}` : ''}${statusLabel ? ` · ${statusLabel}` : ''}`}
        >
          {content}
        </Link>
      ) : (
        <div className="flex flex-1 flex-col">{content}</div>
      )}
      {footer && (
        <div className="mx-3 border-t border-border-subtle text-[11px] leading-4 text-muted-foreground">
          {footer}
        </div>
      )}
      {actions}
    </article>
  );
}

/** Section and service offers share a card but open their own purchase or access flow. */
export function OutletCard({
  product,
  language,
  library = false,
  viewerId,
}: {
  product: OutletProduct;
  language: string;
  library?: boolean;
  viewerId?: string | null;
}) {
  const copy = outletCopy(language);
  const section = product.kind === 'service' ? null : product.section;
  const service = product.kind === 'service' ? product.service : null;
  const trialLabel =
    service?.available && service.freeTrialCount > 0
      ? (viewerId ? copy.freeTrialRemaining : copy.freeTrialMaximum).replace(
          '{count}',
          String(service.freeTrialCount),
        )
      : undefined;
  const post = product.kind === 'service' ? null : product.post;
  const offer = product.kind === 'service' ? product.service : product.section;
  const unavailable = service ? !service.available : section?.status === 'unavailable';
  const href = productHref(product, language, library);
  const sourceLabel =
    post && (post.title?.trim() || post.previewText?.trim() || copy.original);
  const category = post?.categories
    .find((item) => ['crypto', 'finance', 'ai', 'society'].includes(item.toLowerCase()))
    ?.toLowerCase() as 'crypto' | 'finance' | 'ai' | 'society' | undefined;
  const notice = unavailable
    ? copy.unavailable
    : section?.isPurchased && !section.canRead
      ? copy.noAccess
      : section?.status === 'ended'
        ? copy.ended
        : section?.status === 'public'
          ? copy.public
          : undefined;
  return (
    <OutletCardView
      id={product.id}
      kind={product.kind ?? 'section'}
      href={href}
      language={language}
      trialLabel={trialLabel}
      offer={{
        title:
          offer.title ||
          post?.title ||
          (service ? copy.paidService : copy.sectionFallback),
        description: offer.description,
        thumbnailUrl: unavailable ? null : offer.thumbnailUrl,
        priceDisplay: offer.priceDisplay,
        tokenSymbol: offer.tokenSymbol,
      }}
      category={category && copy[category]}
      notice={notice}
      artwork={
        !unavailable && section?.preview?.items.length ? (
          <PaywallStructureArtwork preview={section.preview} />
        ) : undefined
      }
      priceState={
        section ? (
          <SectionState section={section} language={language} copy={copy} />
        ) : service && service.viewerUsageCount > 0 ? (
          <span className="text-xs whitespace-nowrap text-brand-text">
            {copy.viewerServiceUses.replace('{count}', String(service.viewerUsageCount))}
          </span>
        ) : service?.canUse ? (
          <span className="text-xs text-brand-text">{copy.serviceUsable}</span>
        ) : null
      }
      footer={
        service?.available && service.totalSalesCount !== null ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <ShoppingBag className="size-3.5 shrink-0" aria-hidden="true" />
              {copy.serviceSales.replace(
                '{count}',
                formatCount(service.totalSalesCount, language),
              )}
            </span>
          </div>
        ) : href && sourceLabel ? (
          <Link
            to={href.split('#', 1)[0]}
            className="flex items-center gap-1.5 py-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-ring"
            title={sourceLabel}
          >
            <PostIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{sourceLabel}</span>
          </Link>
        ) : null
      }
      actions={
        viewerId !== undefined && (
          <OutletFavoriteButton
            product={product}
            viewerId={viewerId}
            language={language}
          />
        )
      }
    >
      {product.author && (
        <div className="flex min-w-0 items-center gap-1.5 pt-1 text-[11px] text-muted-foreground">
          {product.author.avatarUrl ? (
            <img
              src={product.author.avatarUrl}
              alt=""
              loading="lazy"
              className="size-4 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="grid size-4 shrink-0 place-items-center rounded-full bg-neutral-soft text-[9px]">
              {(product.author.name || product.author.handle).slice(0, 1)}
            </span>
          )}
          <span className="min-w-0 flex-1 truncate">
            {product.author.name || product.author.handle}
          </span>
          {product.publishedAt && (
            <time
              dateTime={product.publishedAt}
              suppressHydrationWarning
              className="ml-auto shrink-0 whitespace-nowrap"
            >
              {getTimeAgo(product.publishedAt, language)}
            </time>
          )}
        </div>
      )}
    </OutletCardView>
  );
}

export function OutletSellerServiceCard({
  id,
  href,
  language,
  statusLabel,
  ...offer
}: CardOffer & { id: string; href: string; language: string; statusLabel: string }) {
  return (
    <OutletCardView
      id={id}
      kind="service"
      href={href}
      language={language}
      statusLabel={statusLabel}
      offer={{ ...offer, title: offer.title || outletCopy(language).paidService }}
    />
  );
}
