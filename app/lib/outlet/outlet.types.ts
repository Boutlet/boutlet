import type { PostPaywallPreview } from '~/common/utils/paywall-structure-preview';
import type { PostLocalization } from '~/common/utils/post-localization';
import type { PaywallInventory } from '~/lib/posts/paywall-inventory';

export type OutletKind = 'section' | 'service';
export type OutletFilters = {
  type?: 'all' | OutletKind;
  q: string;
  category: 'all' | 'crypto' | 'finance' | 'ai' | 'society';
  maxPrice: string;
  sort: 'rank' | 'latest' | 'price-asc' | 'price-desc' | 'sales';
  hideOwned: boolean;
};

export type OutletSection = {
  id: string;
  key: string;
  title: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  preview: PostPaywallPreview | null;
  priceDisplay: string | null;
  priceAtomic: string | null;
  tokenSymbol: string | null;
  network: string | null;
  saleEndsAt: string | null;
  inventory?: PaywallInventory | null;
  isPurchased: boolean;
  canRead: boolean;
  purchasedAt: string | null;
  status: 'selling' | 'ended' | 'public' | 'unavailable';
};

type OutletProductBase = {
  id: string;
  isFavorite?: boolean;
  author: {
    id: string;
    handle: string;
    name: string | null;
    avatarUrl: string | null;
  } | null;
  publishedAt: string | null;
  salesCount: number;
  rankingCount: number;
};

export type OutletSectionProduct = OutletProductBase & {
  kind?: 'section';
  section: OutletSection;
  post: {
    id: string;
    title: string | null;
    previewText?: string | null;
    lang: string | null;
    localization?: PostLocalization;
    categories: string[];
  } | null;
};

export type OutletService = {
  id: string;
  title: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  versionId: string | null;
  planId: string | null;
  priceDisplay: string | null;
  priceAtomic: string | null;
  tokenSymbol: string | null;
  available: boolean;
  isPurchased: boolean;
  canUse: boolean;
  freeTrialCount: number;
  orderId: string | null;
  viewerUsageCount: number;
  totalSalesCount: number | null;
};

export type OutletServiceProduct = OutletProductBase & {
  kind: 'service';
  service: OutletService;
};

export type OutletProduct = OutletSectionProduct | OutletServiceProduct;

/** Section ids and service ids are issued by separate tables. */
export function outletProductKey(product: Pick<OutletProduct, 'id' | 'kind'>) {
  return `${product.kind ?? 'section'}:${product.id}`;
}

export type OutletListing = { items: OutletProduct[]; cursor: string | null };
export type OutletLoaderData = {
  listing: OutletListing;
  filters: OutletFilters;
  scope: {
    viewerId: string | null;
    language: string;
    servicesEnabled?: boolean;
  };
};
