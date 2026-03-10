// import { Types } from 'mongoose';

// import AssetModel from '~/.server/db/mongoose/models/asset';
// import AssetStatModel from '~/.server/db/mongoose/models/asset-stat';
// import SocialModel, { type Social } from '~/.server/db/mongoose/models/social';
// import SocialPaywallContentModel, {
//   type SocialPaywallContent,
// } from '~/.server/db/mongoose/models/social-paywall-content';
// import SocialProviderModel from '~/.server/db/mongoose/models/social-provider';
// import { searchMongoose } from '~/.server/db/mongoose/search';
// import { prisma } from '~/.server/db/prisma/prisma';
// import { MeiliIndex, search } from '~/.server/lib/meilisearch';
// import { PROTECTED_RESOURCE_TTL_SEC } from '~/common/config';
// import { OrderBy, SocialLang, SocialStatus, type SocialType } from '~/common/constants';
// import type { Lean } from '~/common/types';
// import type { PaywallContentPreview } from '~/lib/social-note/types/social-block';

// import { buildPaywallContentsAndPreviews } from './utils/build-paywall-contents';
// import { signProtectedImagesInPaywallContents } from './utils/paywall-signed-url';

// // * 소셜 검색
// interface SearchSocialsArgs {
//   types?: SocialType[];
//   lang?: string;
//   orderBy?: OrderBy;
//   limit?: number;
//   keyword?: string;
//   symbols?: string[];
//   categories?: string[];
//   tags?: string[];
//   visibility?: boolean;
//   withTranslated?: boolean;
//   status?: 'draft' | 'published' | 'archived';
//   from?: number;
//   to?: number;
//   cursor?: string | null;
//   select?: string[];
//   withPaywallContents?: boolean;
//   userId?: string;
// }

// export const searchSocials = async ({
//   types,
//   lang,
//   orderBy,
//   limit,
//   keyword,
//   symbols,
//   categories,
//   tags,
//   visibility = true,
//   withTranslated = true,
//   status = 'published',
//   from,
//   to,
//   cursor,
//   select,
//   withPaywallContents = true,
//   userId,
// }: SearchSocialsArgs) => {
//   const sort = (() => {
//     switch (orderBy) {
//       case OrderBy.DESC:
//         return ['publishedAt:desc', 'id:asc'];
//       case OrderBy.ASC:
//         return ['publishedAt:asc', 'id:asc'];
//       default:
//         return ['id:asc'];
//     }
//   })();

//   const filter = (() => {
//     const filters: string[] = [];
//     switch (orderBy) {
//       default:
//         break;
//     }
//     if (types && types.length > 0) {
//       filters.push(`type IN [${types.map((t) => `"${t}"`).join(', ')}]`);
//     }
//     if (lang) {
//       if (!withTranslated) {
//         if (Object.values(SocialLang).includes(lang as SocialLang)) {
//           filters.push(`lang = "${lang}"`);
//         } else {
//           filters.push(`lang = "${SocialLang.EN}"`); // 기본값 영어
//         }
//       } else {
//         filters.push(`lang = "${lang}" OR (lang != "${lang}" AND isTranslated = true)`);
//       }
//     }
//     if (symbols && symbols.length > 0) {
//       filters.push(`symbols IN [${symbols.map((s) => `"${s}"`).join(', ')}]`);
//     }
//     if (categories && categories.length > 0) {
//       filters.push(`categories IN [${categories.map((c) => `"${c}"`).join(', ')}]`);
//     }
//     if (tags && tags.length > 0) {
//       filters.push(`tags IN [${tags.map((t) => `"${t}"`).join(', ')}]`);
//     }
//     if (visibility !== undefined) {
//       filters.push(`visibility = ${visibility}`);
//     }
//     if (status) {
//       filters.push(`status = "${status}"`);
//     }
//     if (from) {
//       filters.push(`publishedAt >= ${from}`);
//     }
//     if (to) {
//       filters.push(`publishedAt <= ${to}`);
//     }
//     return filters;
//   })();

//   const attributesToRetrieve = (() => {
//     switch (orderBy) {
//       case OrderBy.DESC:
//       case OrderBy.ASC:
//         return ['_id', 'id', 'postId', 'type', 'lang', 'symbols', 'tags', 'publishedAt'];
//       default:
//         return ['_id', 'id', 'postId', 'type', 'lang', 'symbols', 'categories', 'tags'];
//     }
//   })();

//   const searchResult = await search<{ _id: string; id: number; postId: string }>(
//     MeiliIndex.SOCIAL,
//     {
//       query: keyword,
//       sort,
//       filter,
//       limit,
//       cursor,
//       attributesToRetrieve,
//     },
//   );

//   const mongoSort = (() => {
//     switch (orderBy) {
//       case OrderBy.DESC:
//         return { publishedAt: -1, _id: 1 };
//       case OrderBy.ASC:
//         return { publishedAt: 1, _id: 1 };
//       default:
//         return { _id: 1 };
//     }
//   })();

//   const mongoResult =
//     select && select.length > 0
//       ? await SocialModel()
//           .find({
//             _id: { $in: searchResult.items.map((item) => item._id) },
//           })
//           .select(select.join(' '))
//           .sort(mongoSort as any)
//           .lean<Lean<Social[]>>()
//       : await SocialModel()
//           .find({
//             _id: { $in: searchResult.items.map((item) => item._id) },
//           })
//           .sort(mongoSort as any)
//           .lean<Lean<Social[]>>();
//   await AssetStatModel().populate(mongoResult, {
//     path: 'ref.assetStats',
//     model: AssetStatModel(),
//     select: '_id asset',
//     options: {
//       lean: true,
//       populate: {
//         path: 'asset',
//         model: AssetModel(),
//         options: { lean: true },
//       },
//     },
//   });
//   if (!mongoResult || mongoResult.length === 0) {
//     return {
//       items: [] as typeof merged,
//       paywallContents:
//         withPaywallContents && userId ? ([] as Lean<SocialPaywallContent[]>) : null,
//       cursor: null as string | null,
//     };
//   }
//   const pgOrderBy = (() => {
//     switch (orderBy) {
//       case OrderBy.DESC:
//         return { publishedAt: 'desc' };
//       case OrderBy.ASC:
//         return { publishedAt: 'asc' };
//       default:
//         return { publishedAt: 'desc' };
//     }
//   })();
//   // PG에서 postId로 정렬된 결과 가져오기
//   const pgResult = await prisma.social.findMany({
//     where: {
//       id: { in: searchResult.items.map((item) => item.postId) },
//     },
//     include: {
//       author: {
//         include: {
//           currentAvatar: true,
//         },
//       },
//       reactions: {
//         include: {
//           user: true,
//         },
//       },
//     },
//     orderBy: pgOrderBy as any,
//   });

//   // 병합
//   const merged = pgResult.map((p) => {
//     const mongo = mongoResult.find((m) => p.docId === m._id.toString());
//     return {
//       ...p,
//       ...mongo,
//     };
//   });

//   let paywallContents: Lean<SocialPaywallContent[]> = null;
//   let paywallContentPreviews: PaywallContentPreview[] = null;
//   if (withPaywallContents) {
//     const res = await buildPaywallContentsAndPreviews({ merged, userId });
//     paywallContents = res.paywallContents;
//     paywallContentPreviews = res.paywallContentPreviews;
//     // 보호 URL만 Signed URL로 치환
//     if (paywallContents && paywallContents.length > 0) {
//       await signProtectedImagesInPaywallContents(
//         paywallContents,
//         PROTECTED_RESOURCE_TTL_SEC,
//       );
//     }
//   }

//   return {
//     items: merged,
//     paywallContents, // 접근 권한이 있는 유료 컨텐츠
//     paywallContentPreviews, // 접근 권한이 없는 유료 컨텐츠 미리보기
//     cursor: searchResult.cursor,
//   };
// };

// // * 뉴스 소셜 검색 (PG 데이터 제외)
// interface SearchNewsArgs {
//   types?: SocialType[];
//   lang?: string;
//   orderBy?: OrderBy;
//   limit?: number;
//   keyword?: string;
//   symbols?: string[];
//   categories?: string[];
//   tags?: string[];
//   urgency?: number;
//   visibility?: boolean;
//   withTranslated?: boolean;
//   status?: 'draft' | 'published' | 'archived';
//   from?: Date;
//   to?: Date;
//   cursor?: string | null;
//   select?: string[];
// }

// export const searchNews = async ({
//   types,
//   lang,
//   orderBy,
//   limit,
//   keyword,
//   symbols,
//   categories,
//   tags,
//   urgency,
//   visibility = true,
//   withTranslated = true,
//   status = 'published',
//   from,
//   to,
//   cursor,
//   select,
// }: SearchNewsArgs) => {
//   const sort = (() => {
//     switch (orderBy) {
//       case OrderBy.DESC:
//         return ['publishedAt:desc', 'id:asc'];
//       case OrderBy.ASC:
//         return ['publishedAt:asc', 'id:asc'];
//       default:
//         return ['id:asc'];
//     }
//   })();

//   const filter = (() => {
//     const filters: string[] = [];
//     switch (orderBy) {
//       default:
//         break;
//     }
//     if (types && types.length > 0) {
//       filters.push(`type IN [${types.map((t) => `"${t}"`).join(', ')}]`);
//     }
//     if (lang) {
//       if (!withTranslated) {
//         if (Object.values(SocialLang).includes(lang as SocialLang)) {
//           filters.push(`lang = "${lang}"`);
//         } else {
//           filters.push(`lang = "${SocialLang.EN}"`); // 기본값 영어
//         }
//       } else {
//         filters.push(`lang = "${lang}" OR (lang != "${lang}" AND isTranslated = true)`);
//       }
//     }
//     if (symbols && symbols.length > 0) {
//       filters.push(`symbols IN [${symbols.map((s) => `"${s}"`).join(', ')}]`);
//     }
//     if (categories && categories.length > 0) {
//       filters.push(`categories IN [${categories.map((c) => `"${c}"`).join(', ')}]`);
//     }
//     if (tags && tags.length > 0) {
//       filters.push(`tags IN [${tags.map((t) => `"${t}"`).join(', ')}]`);
//     }
//     if (visibility !== undefined) {
//       filters.push(`visibility = ${visibility}`);
//     }
//     if (status) {
//       filters.push(`status = "${status}"`);
//     }
//     if (from) {
//       filters.push(`publishedAt >= ${from.getTime()}`);
//     }
//     if (to) {
//       filters.push(`publishedAt <= ${to.getTime()}`);
//     }
//     if (urgency) {
//       filters.push(`urgency >= ${urgency}`);
//     }
//     return filters;
//   })();

//   const attributesToRetrieve = (() => {
//     switch (orderBy) {
//       case OrderBy.DESC:
//       case OrderBy.ASC:
//         return ['_id', 'id', 'type', 'lang', 'symbols', 'tags', 'publishedAt', 'urgency'];
//       default:
//         return ['_id', 'id', 'type', 'lang', 'symbols', 'categories', 'tags', 'urgency'];
//     }
//   })();

//   const searchResult = await search(MeiliIndex.SOCIAL, {
//     query: keyword,
//     sort,
//     filter,
//     limit,
//     cursor,
//     attributesToRetrieve,
//   });

//   const mongoSort = (() => {
//     switch (orderBy) {
//       case OrderBy.DESC:
//         return { publishedAt: -1, _id: 1 };
//       case OrderBy.ASC:
//         return { publishedAt: 1, _id: 1 };
//       default:
//         return { _id: 1 };
//     }
//   })();

//   const result =
//     select && select.length > 0
//       ? await SocialModel()
//           .find({
//             _id: { $in: searchResult.items.map((item) => item._id) },
//           })
//           .select(select.join(' '))
//           .sort(mongoSort as any)
//           .lean<Lean<Social[]>>()
//       : await SocialModel()
//           .find({
//             _id: { $in: searchResult.items.map((item) => item._id) },
//           })
//           .sort(mongoSort as any)
//           .lean<Lean<Social[]>>();
//   await AssetStatModel().populate(result, {
//     path: 'ref.assetStats',
//     model: AssetStatModel(),
//     select: '_id asset',
//     options: {
//       lean: true,
//       populate: {
//         path: 'asset',
//         model: AssetModel(),
//         options: { lean: true },
//       },
//     },
//   });
//   await SocialProviderModel().populate(result, {
//     path: 'provider',
//     model: SocialProviderModel(),
//     options: { lean: true },
//   });

//   return {
//     items: result,
//     cursor: searchResult.cursor,
//   };
// };

// // * 뉴스 소셜 조회: MeiliSearch가 아닌 mongoose에서 직접 ID 리스트로 조회 (PG 데이터 제외)
// export const searchNewsByIds = async (ids: string[], orderBy?: OrderBy) => {
//   const match: Record<string, any> = {
//     _id: { $in: ids.map((id) => new Types.ObjectId(id)) },
//   };

//   const sort = (() => {
//     switch (orderBy) {
//       case OrderBy.DESC:
//         return { publishedAt: -1, _id: 1 };
//       case OrderBy.ASC:
//         return { publishedAt: 1, _id: 1 };
//       default:
//         return { _id: 1 };
//     }
//   })();

//   const result = await searchMongoose<Social>(SocialModel(), {
//     match,
//     sort,
//   });
//   await AssetStatModel().populate(result.items, {
//     path: 'ref.assetStats',
//     model: AssetStatModel(),
//     select: '_id asset',
//     options: {
//       lean: true,
//       populate: {
//         path: 'asset',
//         model: AssetModel(),
//         options: { lean: true },
//       },
//     },
//   });
//   await SocialProviderModel().populate(result.items, {
//     path: 'provider',
//     model: SocialProviderModel(),
//     options: { lean: true },
//   });

//   return {
//     items: result.items,
//     cursor: result.cursor,
//   };
// };

// interface FindSocialByIdArgs {
//   socialDocId: string;
//   userId?: string;
//   withPaywallContents?: boolean;
// }

// export const findSocialById = async ({
//   socialDocId,
//   userId,
//   withPaywallContents = true,
// }: FindSocialByIdArgs) => {
//   const [socialDoc, pgSocial] = await Promise.all([
//     SocialModel()
//       .findOne({
//         _id: socialDocId,
//       })
//       .populate({
//         path: 'ref.assetStats',
//         model: AssetStatModel(),
//         select: '_id asset lastPrice lastPriceChange lastPriceChangePercent',
//         options: {
//           lean: true,
//           populate: {
//             path: 'asset',
//             model: AssetModel(),
//             options: { lean: true },
//           },
//         },
//       })
//       .populate({
//         path: 'provider',
//         model: SocialProviderModel(),
//         options: { lean: true },
//       })
//       .lean<Lean<Social>>(),
//     prisma.social.findFirst({
//       where: {
//         docId: socialDocId,
//       },
//       include: {
//         author: {
//           include: {
//             currentAvatar: true,
//           },
//         },
//         reactions: {
//           include: {
//             user: true,
//           },
//         },
//       },
//     }),
//   ]);
//   const merged = {
//     ...socialDoc,
//     ...(pgSocial && { ...pgSocial }),
//   };
//   let paywallContents: Lean<SocialPaywallContent[]> = null;
//   let paywallContentPreviews: PaywallContentPreview[] = null;
//   if (withPaywallContents) {
//     const res = await buildPaywallContentsAndPreviews({ merged: [merged], userId });
//     paywallContents = res.paywallContents;
//     paywallContentPreviews = res.paywallContentPreviews;
//     // 보호 URL만 Signed URL로 치환
//     if (paywallContents && paywallContents.length > 0) {
//       await signProtectedImagesInPaywallContents(
//         paywallContents,
//         PROTECTED_RESOURCE_TTL_SEC,
//       );
//     }
//   }

//   return {
//     social: merged,
//     paywallContents,
//     paywallContentPreviews,
//   };
// };

// export const findSocialDraft = async (
//   userId: string,
//   includePaywallContents: boolean = false,
// ) => {
//   const socialDoc = await SocialModel()
//     .findOne({
//       authorId: userId,
//       status: SocialStatus.DRAFT,
//     })
//     .populate({
//       path: 'ref.assetStats',
//       model: AssetStatModel(),
//       select: '_id asset lastPrice lastPriceChange lastPriceChangePercent',
//       options: {
//         lean: true,
//         populate: {
//           path: 'asset',
//           model: AssetModel(),
//           options: { lean: true },
//         },
//       },
//     })
//     .populate({
//       path: 'provider',
//       model: SocialProviderModel(),
//       options: { lean: true },
//     })
//     .lean<Lean<Social>>();
//   if (!socialDoc) {
//     return null;
//   }
//   const pgSocial = await prisma.social.findFirst({
//     where: {
//       docId: socialDoc._id.toString(),
//     },
//     include: {
//       author: {
//         include: {
//           currentAvatar: true,
//         },
//       },
//       reactions: {
//         include: {
//           user: true,
//         },
//       },
//     },
//   });
//   const merged = {
//     ...socialDoc,
//     ...(pgSocial && { ...pgSocial }),
//   };

//   return {
//     social: merged,
//     paywallContents: includePaywallContents
//       ? await SocialPaywallContentModel()
//           .find({
//             socialDocId: socialDoc._id,
//           })
//           .lean<Lean<SocialPaywallContent[]>>()
//       : null,
//   };
// };
