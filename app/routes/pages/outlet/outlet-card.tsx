import { BookOpen, Check, LockKeyhole } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import {
  formatPaywallAmount,
  paywallInventoryLabel,
  paywallReaderCopy,
} from '~/components/domain/post/paywall/paywall-reader-copy';
import { PaywallStructureArtwork } from '~/components/domain/post/paywall/paywall-structure-artwork';
import { PostIcon } from '~/components/icons';
import { getTimeAgo } from '~/lib/date';
import type { OutletProduct, OutletSection } from '~/lib/outlet/outlet.types';
import { getPaywallPostPath } from '~/lib/posts/paywall-anchor';

import { type OutletCopy, outletCopy } from './outlet-copy';
import { OutletFavoriteButton } from './outlet-favorite-button';

export function outletSectionHref(
  product: OutletProduct,
  section: OutletSection = product.section,
  language?: string,
) {
  return product.post?.id && section.key && section.status !== 'unavailable'
    ? getPaywallPostPath({
        postId: product.post.id,
        paywallKey: section.key,
        language,
        localization: product.post.localization,
      })
    : null;
}

function SectionState({ section, copy }: { section: OutletSection; copy: OutletCopy }) {
  if (section.isPurchased)
    return (
      <span className="inline-flex items-center gap-1 text-xs text-brand-text">
        <Check className="size-3" aria-hidden="true" />
        {copy.purchased}
      </span>
    );
  if (section.canRead)
    return <span className="text-xs text-brand-text">{copy.readable}</span>;
  return null;
}

/** One card is one public product preview. Opening it reuses the source paywall. */
export function OutletCard({
  product,
  language,
  viewerId,
}: {
  product: OutletProduct;
  language: string;
  library?: boolean;
  viewerId?: string | null;
}) {
  const copy = outletCopy(language);
  const section = product.section;
  const href = outletSectionHref(product, section, language);
  const title = section.title || product.post?.title || copy.sectionFallback;
  const sourceLabel = product.post?.title?.trim() || product.post?.previewText?.trim();
  const unavailable = section.status === 'unavailable';
  const inventory =
    section.status === 'selling' && !section.canRead && section.inventory
      ? section.inventory
      : null;
  const inventoryCopy = inventory ? paywallReaderCopy(language) : undefined;
  const category = product.post?.categories
    .find((item) => ['crypto', 'finance', 'ai', 'society'].includes(item.toLowerCase()))
    ?.toLowerCase() as 'crypto' | 'finance' | 'ai' | 'society' | undefined;
  const content: ReactNode = (
    <>
      <div
        className="relative flex aspect-[2.6] max-h-36 shrink-0 items-center justify-center overflow-hidden bg-neutral-soft/60 text-muted-foreground"
        aria-hidden="true"
      >
        {section.thumbnailUrl && !unavailable ? (
          <img
            src={section.thumbnailUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        ) : section.preview?.items.length && !unavailable ? (
          <PaywallStructureArtwork preview={section.preview} />
        ) : (
          <BookOpen className="size-12 opacity-30" strokeWidth={1} />
        )}
        <span className="absolute top-2.5 left-3 inline-flex items-center gap-1 rounded-md bg-surface/80 px-1.5 py-1 text-[10px] text-muted-foreground">
          <LockKeyhole className="size-3" />
          {copy.paidSection}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <p className="text-[11px] text-muted-foreground">
          {category ? copy[category] : copy.paidSection}
        </p>
        <h2 className="line-clamp-2 text-sm leading-5 font-semibold wrap-anywhere">
          {title}
        </h2>
        {section.description && (
          <p className="line-clamp-1 text-xs leading-4 text-muted-foreground">
            {section.description}
          </p>
        )}
        {inventory && inventoryCopy && (
          <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
            <span>
              {inventoryCopy.limitedQuantity.replace(
                '{count}',
                String(inventory.maxSupply),
              )}
            </span>
            <span>{paywallInventoryLabel(inventoryCopy, inventory)}</span>
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
          {section.priceDisplay !== null && (
            <p className="text-lg font-bold tracking-tight tabular-nums">
              {formatPaywallAmount(section.priceDisplay)}{' '}
              <span className="text-xs font-medium tracking-normal text-muted-foreground">
                {section.tokenSymbol}
              </span>
            </p>
          )}
          <SectionState section={section} copy={copy} />
        </div>
        {unavailable ? (
          <p className="text-xs text-muted-foreground">{copy.unavailable}</p>
        ) : section.isPurchased && !section.canRead ? (
          <p className="text-xs text-muted-foreground">{copy.noAccess}</p>
        ) : section.status === 'ended' ? (
          <p className="text-xs text-muted-foreground">{copy.ended}</p>
        ) : section.status === 'public' ? (
          <p className="text-xs text-muted-foreground">{copy.public}</p>
        ) : null}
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
      </div>
    </>
  );
  return (
    <article
      data-list-item-id={product.id}
      className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface"
    >
      {href ? (
        <Link
          to={href}
          className="flex flex-1 flex-col rounded-t-xl outline-offset-[-3px] focus-visible:outline-2 focus-visible:outline-brand-ring"
          aria-label={`${title}${section.priceDisplay !== null ? ` · ${formatPaywallAmount(section.priceDisplay)} ${section.tokenSymbol}` : ''}`}
        >
          {content}
        </Link>
      ) : (
        <div className="flex flex-1 flex-col">{content}</div>
      )}
      {viewerId !== undefined && (
        <OutletFavoriteButton product={product} viewerId={viewerId} language={language} />
      )}
      {href && sourceLabel && (
        <div className="mx-3 border-t border-border-subtle">
          <Link
            to={href}
            className="flex items-center gap-1.5 py-2 text-[11px] leading-4 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand-ring"
            title={sourceLabel}
          >
            <PostIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{sourceLabel}</span>
          </Link>
        </div>
      )}
    </article>
  );
}
