import { BookOpen, Check, FileText, LockKeyhole } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { formatPaywallAmount } from '~/components/domain/post/paywall/paywall-reader-copy';
import { PaywallStructureArtwork } from '~/components/domain/post/paywall/paywall-structure-artwork';
import type { OutletProduct, OutletSection } from '~/lib/outlet/outlet.types';
import { getPaywallPostPath } from '~/lib/posts/paywall-anchor';

import { type OutletCopy, outletCopy } from './outlet-copy';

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
}: {
  product: OutletProduct;
  language: string;
  library?: boolean;
}) {
  const copy = outletCopy(language);
  const section = product.section;
  const href = outletSectionHref(product, section, language);
  const title = section.title || product.post?.title || copy.sectionFallback;
  const unavailable = section.status === 'unavailable';
  const category = product.post?.categories
    .find((item) => ['crypto', 'finance', 'ai', 'society'].includes(item.toLowerCase()))
    ?.toLowerCase() as 'crypto' | 'finance' | 'ai' | 'society' | undefined;
  const content: ReactNode = (
    <>
      <div
        className="relative flex aspect-[1.7] shrink-0 items-center justify-center overflow-hidden bg-brand-soft text-brand-text"
        aria-hidden="true"
      >
        {section.thumbnailUrl && !unavailable ? (
          <img
            src={section.thumbnailUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-300 group-hover/product:scale-[1.025]"
          />
        ) : (
          <>
            <div className="absolute inset-0 bg-linear-to-br from-transparent via-transparent to-foreground/5" />
            <div className="relative flex w-full items-center gap-3 px-5 py-6">
              <div className="min-w-0 flex-1 space-y-3">
                <LockKeyhole className="size-4 opacity-60" />
                <p className="line-clamp-3 text-sm leading-relaxed font-semibold wrap-anywhere">
                  {title}
                </p>
              </div>
              <div className="relative aspect-[0.8] w-[42%] shrink-0 rotate-6 opacity-70">
                {section.preview?.items.length && !unavailable ? (
                  <PaywallStructureArtwork preview={section.preview} />
                ) : (
                  <BookOpen className="mx-auto size-16 opacity-40" strokeWidth={1} />
                )}
              </div>
            </div>
          </>
        )}
        {section.thumbnailUrl && (
          <span className="absolute top-3 left-3 rounded-md bg-background/90 px-2 py-1 text-[11px] text-foreground">
            {copy.paidSection}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4 t:p-5">
        <p className="text-xs text-muted-foreground">
          {category ? copy[category] : copy.paidSection}
        </p>
        <h2 className="line-clamp-2 min-h-12 text-base leading-6 font-semibold wrap-anywhere transition-colors group-hover/product:text-brand-text">
          {title}
        </h2>
        {section.description && (
          <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
            {section.description}
          </p>
        )}
        <div className="mt-auto flex min-h-10 flex-wrap items-center justify-between gap-2 pt-3">
          {section.priceDisplay !== null && (
            <p className="text-xl font-bold tracking-tight tabular-nums">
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
          <div className="flex min-w-0 items-center gap-2 pt-2 text-xs text-muted-foreground">
            {product.author.avatarUrl ? (
              <img
                src={product.author.avatarUrl}
                alt=""
                loading="lazy"
                className="size-5 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-neutral-soft text-[10px]">
                {(product.author.name || product.author.handle).slice(0, 1)}
              </span>
            )}
            <span className="truncate">
              {product.author.name || product.author.handle}
            </span>
          </div>
        )}
      </div>
    </>
  );
  return (
    <article
      data-list-item-id={product.id}
      className="group/product flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface transition-[border-color,box-shadow] hover:border-border-strong hover:shadow-sm"
    >
      {href ? (
        <Link
          to={href}
          className="flex flex-1 flex-col rounded-t-2xl outline-offset-[-3px] focus-visible:outline-2 focus-visible:outline-brand-ring"
          aria-label={`${title}${section.priceDisplay !== null ? ` · ${formatPaywallAmount(section.priceDisplay)} ${section.tokenSymbol}` : ''}`}
        >
          {content}
        </Link>
      ) : (
        <div className="flex flex-1 flex-col">{content}</div>
      )}
      {href && product.post?.title && (
        <div className="mx-4 border-t border-border-subtle t:mx-5">
          <Link
            to={href}
            className="flex items-center gap-1.5 py-3 text-xs leading-5 text-muted-foreground hover:text-brand-text focus-visible:outline-2 focus-visible:outline-brand-ring"
            title={`${copy.original} · ${product.post.title}`}
          >
            <FileText className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {copy.original} · {product.post.title}
            </span>
          </Link>
        </div>
      )}
    </article>
  );
}
