// import { PaywallAccessStatus } from '@prisma/client';

// import { prisma } from '~/.server/db/prisma/prisma';
// import type {
//   ListingSourceType,
//   ListingStatus,
// } from '~/.server/db/prisma/search/searchable-listing';
// import { MeiliIndex, search } from '~/.server/lib/meilisearch';
// import { OrderBy } from '~/common/constants';
// import type { PaywallContentPreview } from '~/lib/social-note/types/social-block';

// import { buildPaywallContentPreviewsForListings } from '../socials/utils/build-paywall-previews';

// // * 리스팅 검색
// interface SearchListingsArgs {
//   orderBy?: OrderBy;
//   limit?: number;
//   sourceType?: ListingSourceType;
//   keyword?: string;
//   categories?: string[];
//   tags?: string[];
//   status?: ListingStatus;
//   cursor?: string | null;
//   userId?: string;
// }

// export const searchListings = async ({
//   orderBy,
//   limit,
//   sourceType,
//   keyword,
//   categories,
//   tags,
//   status,
//   cursor,
//   userId,
// }: SearchListingsArgs) => {
//   const sort = (() => {
//     switch (orderBy) {
//       case OrderBy.DESC:
//         return ['createdAt:desc', 'id:desc'];
//       case OrderBy.ASC:
//         return ['createdAt:asc', 'id:desc'];
//       default:
//         return ['createdAt:desc', 'id:desc'];
//     }
//   })();

//   const filter = (() => {
//     const filters: string[] = [];
//     switch (orderBy) {
//       default:
//         break;
//     }
//     if (sourceType) {
//       filters.push(`sourceType = "${sourceType}"`);
//     }
//     if (categories && categories.length > 0) {
//       filters.push(`categories IN [${categories.map((c) => `"${c}"`).join(', ')}]`);
//     }
//     if (tags && tags.length > 0) {
//       filters.push(`tags IN [${tags.map((t) => `"${t}"`).join(', ')}]`);
//     }
//     if (status) {
//       filters.push(`status = "${status}"`);
//     }
//     return filters;
//   })();

//   const attributesToRetrieve = (() => {
//     switch (orderBy) {
//       case OrderBy.DESC:
//       case OrderBy.ASC:
//         return ['id', 'sourceType', 'status', 'categories', 'tags', 'createdAt'];
//       default:
//         return ['id', 'sourceType', 'status', 'categories', 'tags', 'createdAt'];
//     }
//   })();

//   const searchResult = await search<{ id: string }>(MeiliIndex.LISTINGS, {
//     query: keyword,
//     sort,
//     filter,
//     limit,
//     cursor,
//     attributesToRetrieve,
//   });
//   if (searchResult.items.length === 0) {
//     return {
//       items: [] as typeof pgResult,
//       cursor: null,
//     };
//   }

//   const pgOrderBy = (() => {
//     switch (orderBy) {
//       case OrderBy.DESC:
//         return [{ createdAt: 'desc' }, { id: 'desc' }];
//       case OrderBy.ASC:
//         return [{ createdAt: 'asc' }, { id: 'asc' }];
//       default:
//         return [{ createdAt: 'desc' }, { id: 'desc' }];
//     }
//   })();
//   // PG에서 id로 정렬된 결과 가져오기
//   const pgResult = await prisma.listing.findMany({
//     where: {
//       id: { in: searchResult.items.map((item) => item.id) },
//     },
//     orderBy: pgOrderBy as any,
//   });

//   // listings 조회 후 (pgResult 얻은 직후)
//   const paywallContentDocIds = pgResult
//     .map((l) => l.paywallContentDocId)
//     .filter((v): v is string => typeof v === 'string' && v.length > 0);

//   const paywallContentPreviews =
//     paywallContentDocIds.length > 0
//       ? await buildPaywallContentPreviewsForListings({ paywallContentDocIds })
//       : ([] as PaywallContentPreview[]);

//   const allowedPaywallContentKeysSet = new Set<string>();

//   if (userId) {
//     // 1) 현재 페이지의 listing 중 내부 paywall 식별자 수집
//     const pairs = pgResult
//       .map((l) => ({
//         socialDocId: l.socialDocId,
//         paywallKey: l.paywallKey,
//         sellerUserId: l.sellerUserId,
//       }))
//       .filter(
//         (
//           p,
//         ): p is {
//           socialDocId: string;
//           paywallKey: string;
//           sellerUserId: string | null;
//         } =>
//           typeof p.socialDocId === 'string' &&
//           p.socialDocId.length > 0 &&
//           typeof p.paywallKey === 'string' &&
//           p.paywallKey.length > 0,
//       );
//     if (pairs.length > 0) {
//       // 2) (선택) 판매자 본인은 항상 허용 처리하고 싶다면
//       for (const p of pairs) {
//         if (p.sellerUserId && p.sellerUserId === userId) {
//           allowedPaywallContentKeysSet.add(`${p.socialDocId}:${p.paywallKey}`);
//         }
//       }
//       // 3) DB access 조회 (active + 기간 유효)
//       const uniqueSocialDocIds = [...new Set(pairs.map((p) => p.socialDocId))];
//       const now = new Date();
//       const accessList = await prisma.socialPaywallAccess.findMany({
//         where: {
//           userId,
//           socialDocId: { in: uniqueSocialDocIds },
//           status: PaywallAccessStatus.active,
//           grantedAt: { lte: now },
//           OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
//         },
//         select: {
//           socialDocId: true,
//           paywallKey: true,
//         },
//       });
//       for (const a of accessList) {
//         allowedPaywallContentKeysSet.add(`${a.socialDocId}:${a.paywallKey}`);
//       }
//     }
//   }
//   const allowedPaywallContentKeys = [...allowedPaywallContentKeysSet];

//   return {
//     items: pgResult,
//     cursor: searchResult.cursor,
//     paywallContentPreviews,
//     allowedPaywallContentKeys,
//   };
// };
