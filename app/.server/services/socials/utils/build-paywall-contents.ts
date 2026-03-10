// import { PaywallAccessStatus } from '@prisma/client';
// import { Types } from 'mongoose';

// import SocialPaywallContentModel, {
//   type SocialPaywallContent,
// } from '~/.server/db/mongoose/models/social-paywall-content';
// import { prisma } from '~/.server/db/prisma/prisma';
// import type { Lean } from '~/common/types';
// import type { PaywallContentPreview } from '~/lib/social-note/types/social-block';

// type MergedSocialLike = { _id: any; structure?: { blocks?: any[] } };

// type BuildPaywallResult = {
//   paywallContents: Lean<SocialPaywallContent[]>;
//   paywallContentPreviews: PaywallContentPreview[];
// };

// type PaywallPair = { socialDocId: string; key: string };

// const collectPaywallPairs = (merged: MergedSocialLike[]): PaywallPair[] => {
//   const pairs: PaywallPair[] = [];
//   for (const m of merged) {
//     const blocks = m?.structure?.blocks ?? [];
//     for (const b of blocks) {
//       if (b?.type === 'paywall' && typeof b?.key === 'string' && b.key.length > 0) {
//         pairs.push({ socialDocId: m._id.toString(), key: b.key });
//       }
//     }
//   }
//   return pairs;
// };

// const countInlineLines = (nodes?: any[]): number => {
//   if (!nodes || nodes.length === 0) return 0;

//   let breaks = 0;
//   const walk = (arr: any[]) => {
//     for (const n of arr) {
//       if (!n) continue;
//       if (n.type === 'br') breaks += 1;

//       // 안전하게: 텍스트 내용 자체는 쓰지 않고 '\n' 개수만 센다
//       if (typeof n.text === 'string') {
//         for (let i = 0; i < n.text.length; i++) if (n.text[i] === '\n') breaks += 1;
//       }

//       if (Array.isArray(n.children)) walk(n.children);
//     }
//   };
//   walk(nodes);

//   return Math.max(1, breaks + 1);
// };

// const blockLineCount = (block: any): number => {
//   if (!block) return 0;

//   switch (block.type) {
//     case 'paragraph':
//     case 'heading':
//     case 'quote':
//       return countInlineLines(block.children);

//     case 'list': {
//       const items = Array.isArray(block.items) ? block.items : [];
//       let max = 0;
//       for (const it of items) max = Math.max(max, countInlineLines(it?.children));
//       return max;
//     }

//     case 'code': {
//       const code = typeof block.code === 'string' ? block.code : '';
//       if (!code) return 0;
//       let breaks = 0;
//       for (let i = 0; i < code.length; i++) if (code[i] === '\n') breaks += 1;
//       return Math.max(1, breaks + 1);
//     }

//     case 'html': {
//       const html = typeof block.html === 'string' ? block.html : '';
//       if (!html) return 0;
//       // <br> + '\n' 정도만 카운트 (정교 파싱 X)
//       let br = 0;
//       const lower = html.toLowerCase();
//       let idx = 0;
//       while (true) {
//         const next = lower.indexOf('<br', idx);
//         if (next === -1) break;
//         br += 1;
//         idx = next + 3;
//       }
//       let nl = 0;
//       for (let i = 0; i < html.length; i++) if (html[i] === '\n') nl += 1;
//       return Math.max(1, br + nl + 1);
//     }

//     default:
//       return 0;
//   }
// };

// const isTextualBlockType = (type?: string) => {
//   // “텍스트 요소가 있다” 판단용 (내용은 읽지 않음)
//   switch (type) {
//     case 'paragraph':
//     case 'heading':
//     case 'quote':
//     case 'list':
//     case 'code':
//     case 'html':
//     case 'table': // 원치 않으면 빼도 됨
//       return true;
//     default:
//       return false;
//   }
// };

// export const makePreviewFromPaywallContent = (
//   doc: Lean<SocialPaywallContent>,
// ): PaywallContentPreview => {
//   const blocks = doc?.structure?.blocks ?? [];

//   // 1) 이미지 1개라도 있으면 “대표 이미지 메타”는 첫 이미지로 잡기
//   let firstImageBlock: any | null = null;
//   let hasTextual = false;

//   for (const b of blocks) {
//     if (!b) continue;

//     if (!firstImageBlock && b.type === 'image' && b.image) {
//       firstImageBlock = b;
//       // NOTE: break 하지 말고 textual도 같이 체크해야 하므로 계속 순회
//     }

//     if (!hasTextual && isTextualBlockType(b.type)) {
//       hasTextual = true;
//     }

//     // 둘 다 충족되면 더 볼 필요 없음
//     if (firstImageBlock && hasTextual) break;
//   }

//   const hasImage = !!firstImageBlock;

//   // 2) textSize 계산 (text / image-and-text에서 사용 가능)
//   const blockCount = blocks.length;
//   let isLg = blockCount >= 4;

//   if (!isLg) {
//     for (const b of blocks) {
//       if (blockLineCount(b) >= 4) {
//         isLg = true;
//         break;
//       }
//     }
//   }

//   // 3) 타입 결정
//   if (hasImage) {
//     const base = {
//       socialDocId: doc.socialDocId,
//       key: doc.key,
//       blurhash: firstImageBlock?.image?.blurhash,
//       dominantColorHex: firstImageBlock?.image?.dominantColorHex,
//       width: firstImageBlock?.image?.width,
//       height: firstImageBlock?.image?.height,
//     } satisfies Omit<PaywallContentPreview, 'type' | 'textSize'>;

//     if (hasTextual) {
//       return {
//         ...base,
//         type: 'image-and-text',
//         textSize: isLg ? 'lg' : 'sm', // 같이 보여줄 스켈레톤 크기
//       };
//     }

//     return {
//       ...base,
//       type: 'image',
//     };
//   }

//   // 4) 이미지 없으면 text
//   return {
//     socialDocId: doc.socialDocId,
//     key: doc.key,
//     type: 'text',
//     textSize: isLg ? 'lg' : 'sm',
//   };
// };

// const chunk = <T>(arr: T[], size: number): T[][] => {
//   if (size <= 0) return [arr];
//   const out: T[][] = [];
//   for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
//   return out;
// };

// /**
//  * merged 소셜 목록을 바탕으로,
//  * - 권한 있는 paywallContents (mongo docs)
//  * - 권한 없는 paywallContentPreviews (내용 없는 preview)
//  * 를 함께 만들어 반환한다.
//  */
// export const buildPaywallContentsAndPreviews = async (args: {
//   merged: MergedSocialLike[];
//   userId?: string | null;
// }): Promise<BuildPaywallResult> => {
//   const { merged } = args;
//   const userId = args.userId ?? undefined;

//   const paywallPairsRaw = collectPaywallPairs(merged);
//   if (paywallPairsRaw.length === 0) {
//     return { paywallContents: [], paywallContentPreviews: [] };
//   }

//   // 같은 소셜에서 같은 key가 중복으로 등장할 수 있으니 dedupe
//   const paywallPairs = (() => {
//     const seen = new Set<string>();
//     const out: PaywallPair[] = [];
//     for (const p of paywallPairsRaw) {
//       const k = `${p.socialDocId}:${p.key}`;
//       if (seen.has(k)) continue;
//       seen.add(k);
//       out.push(p);
//     }
//     return out;
//   })();

//   // 1) 로그인 상태에서만 access 조회
//   const paywallAccessList = userId
//     ? await prisma.socialPaywallAccess.findMany({
//         where: {
//           userId,
//           socialDocId: { in: [...new Set(paywallPairs.map((p) => p.socialDocId))] },
//           status: PaywallAccessStatus.active,
//           grantedAt: { lte: new Date() },
//           OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
//         },
//         select: {
//           socialDocId: true,
//           paywallKey: true,
//           paywallContentDocId: true,
//         },
//       })
//     : [];

//   const accessKeySet = new Set(
//     paywallAccessList.map((a) => `${a.socialDocId}:${a.paywallKey}`),
//   );

//   // 2) 로그인 상태에서만 paywallContents 조회 (비로그인은 항상 빈 배열)
//   const grantedIds = userId
//     ? paywallAccessList
//         .map((a) => a.paywallContentDocId)
//         .filter(Boolean)
//         .map((id) => new Types.ObjectId(id))
//     : [];

//   const paywallContents: Lean<SocialPaywallContent[]> =
//     userId && grantedIds.length > 0
//       ? await SocialPaywallContentModel()
//           .find({ _id: { $in: grantedIds } })
//           .lean<Lean<SocialPaywallContent[]>>()
//       : ([] as any);

//   // 3) deniedPairs
//   const deniedPairs = userId
//     ? paywallPairs.filter((p) => !accessKeySet.has(`${p.socialDocId}:${p.key}`))
//     : paywallPairs;

//   if (deniedPairs.length === 0) {
//     return { paywallContents, paywallContentPreviews: [] };
//   }

//   // 4) deniedDocs는 (socialDocId + key)로 정확히 좁혀서 조회 (OR chunking)
//   const OR_CHUNK_SIZE = 200; // 너무 커지면 Mongo query 제한/성능 이슈가 생길 수 있어 보수적으로
//   const deniedDocsAll: Lean<SocialPaywallContent[]> = [];

//   const deniedPairsObjId = deniedPairs.map((p) => ({
//     socialDocId: new Types.ObjectId(p.socialDocId),
//     key: p.key,
//   }));

//   for (const c of chunk(deniedPairsObjId, OR_CHUNK_SIZE)) {
//     const docs = await SocialPaywallContentModel()
//       .find({ $or: c })
//       .select(
//         [
//           'socialDocId',
//           'key',
//           // structure 내에서는 "라인 수 판단용" + "이미지 메타"만
//           'structure.blocks.type',
//           'structure.blocks.children',
//           'structure.blocks.items',
//           'structure.blocks.code',
//           'structure.blocks.html',
//           'structure.blocks.image.blurhash',
//           'structure.blocks.image.width',
//           'structure.blocks.image.height',
//           'structure.blocks.image.dominantColorHex',
//         ].join(' '),
//       )
//       .lean<Lean<SocialPaywallContent[]>>();

//     deniedDocsAll.push(...docs);
//   }

//   const map = new Map<string, Lean<SocialPaywallContent>>();
//   for (const d of deniedDocsAll) {
//     map.set(`${d.socialDocId.toString()}:${d.key}`, d);
//   }

//   const paywallContentPreviews = deniedPairs
//     .map((p) => map.get(`${p.socialDocId}:${p.key}`))
//     .filter(Boolean)
//     .map((doc) => makePreviewFromPaywallContent(doc!));

//   return { paywallContents, paywallContentPreviews };
// };
