// import type { Listing } from '@prisma/client';

// import type { SearchableListing } from '~/.server/db/prisma/search/searchable-listing';

// const toUnixMs = (d?: Date | null) => (d ? d.getTime() : null);

// function decimalToMicros(amount?: string | null): number | undefined {
//   if (!amount) return undefined;
//   // USDC/USDT 6 decimals 가정
//   // "1.23" -> 1230000
//   const s = String(amount).trim();
//   if (!s) return undefined;
//   const [i, f = ''] = s.split('.');
//   const frac = (f + '000000').slice(0, 6);
//   const n = Number(i) * 1_000_000 + Number(frac);
//   return Number.isFinite(n) ? n : undefined;
// }

// export function toSearchableListing(listing: Listing, now: Date): SearchableListing {
//   const saleStartsAt = toUnixMs(listing.saleStartsAt);
//   const saleEndsAt = toUnixMs(listing.saleEndsAt);
//   const nowMs = now.getTime();

//   const isOnSale =
//     listing.status === 'active' &&
//     (saleStartsAt == null || saleStartsAt <= nowMs) &&
//     (saleEndsAt == null || saleEndsAt > nowMs);

//   const isLimited = listing.maxSupply != null;
//   const remainingCount =
//     listing.maxSupply != null ? Math.max(0, listing.maxSupply - listing.soldCount) : null;

//   const priceMicros = decimalToMicros(listing.priceAmount);

//   return {
//     id: listing.id,

//     sourceType: listing.sourceType as any,
//     status: listing.status as any,
//     endReason: listing.endReason as any,

//     socialId: listing.socialId ?? undefined,
//     socialDocId: listing.socialDocId ?? undefined,
//     paywallKey: listing.paywallKey ?? undefined,
//     paywallContentDocId: listing.paywallContentDocId ?? undefined,
//     resourceUrl: listing.resourceUrl ?? undefined,
//     discoveredFrom: listing.discoveredFrom ?? undefined,

//     title: listing.title ?? undefined,
//     description: listing.description ?? undefined,

//     sellerUserId: listing.sellerUserId ?? undefined,
//     sellerName: listing.sellerName ?? undefined,
//     sellerHandle: undefined, // 있으면 채워 (예: join해서 가져오거나 snapshot 저장)
//     sellerWallet: listing.sellerWallet ?? undefined,
//     sellerUrl: listing.sellerUrl ?? undefined,

//     token: listing.token ?? undefined,
//     network: listing.network ?? undefined,
//     chain: listing.chain ?? undefined,
//     payTo: listing.payTo ?? undefined,

//     priceAmount: listing.priceAmount ?? undefined,
//     priceMicros,
//     // priceUsd/krw/jpy는 있으면 채우고, 없으면 undefined
//     currency: listing.token ?? undefined,

//     maxSupply: listing.maxSupply ?? null,
//     soldCount: listing.soldCount ?? 0,
//     remainingCount,
//     saleStartsAt,
//     saleEndsAt,
//     isOnSale,
//     isLimited,

//     thumbnailUrl: listing.thumbnailUrl ?? undefined,
//     thumbnailKey: listing.thumbnailKey ?? undefined,

//     trendingScore: (listing as any).trendingScore ?? undefined,
//     trendingUpdatedAt: (listing as any).trendingUpdatedAt
//       ? (listing as any).trendingUpdatedAt.getTime?.()
//       : undefined,
//     trendedAt: (listing as any).trendedAt
//       ? (listing as any).trendedAt.getTime?.()
//       : undefined,

//     createdAt: listing.createdAt.getTime(),
//     updatedAt: listing.updatedAt.getTime(),
//     discoveredAt: listing.discoveredAt ? listing.discoveredAt.getTime() : undefined,
//     lastUpdatedAt: listing.lastUpdatedAt ? listing.lastUpdatedAt.getTime() : undefined,

//     categories: [],
//     tags: [],
//   };
// }
