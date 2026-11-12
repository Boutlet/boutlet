import type { PostPaywallPreview } from '~/common/utils/paywall-structure-preview';
import type { PostLocalization } from '~/common/utils/post-localization';
import type { PaywallInventory } from '~/lib/posts/paywall-inventory';

export type OutletFilters = {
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

export type OutletProduct = {
  id: string;
  /** Missing during rolling deployments means not saved. */
  isFavorite?: boolean;
  post: {
    id: string;
    title: string | null;
    previewText?: string | null;
    lang: string | null;
    localization?: PostLocalization;
    categories: string[];
  } | null;
  author: {
    id: string;
    handle: string;
    name: string | null;
    avatarUrl: string | null;
  } | null;
  publishedAt: string | null;
  section: OutletSection;
  salesCount: number;
  rankingCount: number;
};

export type OutletListing = { items: OutletProduct[]; cursor: string | null };
export type OutletLoaderData = {
  listing: OutletListing;
  filters: OutletFilters;
  scope: { viewerId: string | null; language: string };
};
