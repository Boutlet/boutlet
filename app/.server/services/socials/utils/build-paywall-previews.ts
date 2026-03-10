// import { Types } from 'mongoose';

// import SocialPaywallContentModel, {
//   type SocialPaywallContent,
// } from '~/.server/db/mongoose/models/social-paywall-content';
// import type { Lean } from '~/common/types';
// import type { PaywallContentPreview } from '~/lib/social-note/types/social-block';

// import { makePreviewFromPaywallContent } from './build-paywall-contents';

// // Listing.paywallContentDocId 리스트로 previews 생성
// export const buildPaywallContentPreviewsForListings = async (args: {
//   paywallContentDocIds: string[];
// }): Promise<PaywallContentPreview[]> => {
//   const { paywallContentDocIds } = args;
//   const ids = [...new Set(paywallContentDocIds)].filter(Boolean);
//   if (ids.length === 0) return [];

//   const objectIds = ids.map((id) => new Types.ObjectId(id));

//   // ✅ preview에 필요한 최소 필드만 조회 (본문 텍스트는 “읽지 않고”, 라인수/이미지메타만)
//   const docs = await SocialPaywallContentModel()
//     .find({ _id: { $in: objectIds } })
//     .select(
//       [
//         'socialDocId',
//         'key',
//         'structure.blocks.type',
//         'structure.blocks.children',
//         'structure.blocks.items',
//         'structure.blocks.code',
//         'structure.blocks.html',
//         'structure.blocks.image.blurhash',
//         'structure.blocks.image.width',
//         'structure.blocks.image.height',
//         'structure.blocks.image.dominantColorHex',
//       ].join(' '),
//     )
//     .lean<Lean<SocialPaywallContent[]>>();

//   // 조회 결과를 id 기준으로 맵핑해서 “요청한 listing 순서”대로 previews 배열을 만들고 싶으면 map 사용
//   const byId = new Map<string, Lean<SocialPaywallContent>>();
//   for (const d of docs) byId.set((d as any)._id?.toString?.() ?? '', d);

//   // 여기서는 “존재하는 docs만 previews로 반환”
//   return docs.map((d) => makePreviewFromPaywallContent(d));
// };
