// import { NotificationType, PaywallAccessStatus, SocialStatus } from '@prisma/client';
// import sha256 from 'crypto-js/sha256';

// import type { SocialStructure } from '~/.server/db/mongoose/models/child-schemas/social-structure/social-structure';
// import SocialModel, { type SearchableSocial } from '~/.server/db/mongoose/models/social';
// import SocialPaywallContentModel from '~/.server/db/mongoose/models/social-paywall-content';
// import { prisma } from '~/.server/db/prisma/prisma';
// import { ForbiddenException, NotFoundException } from '~/.server/lib/exceptions';
// import { listingIndex, socialIndex } from '~/.server/lib/meilisearch';
// import { addQueue } from '~/.server/lib/stream/queue';
// import { env, getNowUtc } from '~/.server/lib/utils';
// import { SocialStatus as SocialStatusEnum } from '~/common/constants';
// import { StreamTopic } from '~/common/stream-topics';
// import { structureToMarkdown } from '~/lib/social-note/parse-structure';
// import type { PaywallBlock } from '~/lib/social-note/types/social-block';
// import { extractMentionIds, objectIdToNumber } from '~/lib/utils';
// import { networkToEip155 } from '~/lib/web3/chains';

// import { toSearchableListing } from '../store/utils/listing-utils';
// import type { searchSocials } from './socials.service';

// // BigInt JSON 직렬화 처리
// (BigInt.prototype as any).toJSON = function () {
//   return this.toString();
// };

// interface PublishSocialArgs {
//   userId: string;
//   socialId: string;
// }

// export const publishSocial = async ({ userId, socialId }: PublishSocialArgs) => {
//   const [user, draft] = await Promise.all([
//     prisma.user.findUnique({
//       where: { id: userId },
//       select: { id: true },
//     }),
//     prisma.social.findUnique({
//       where: { id: socialId },
//       select: { id: true, docId: true },
//     }),
//   ]);
//   if (!user) {
//     throw new NotFoundException('User not found');
//   }
//   if (!draft) {
//     throw new NotFoundException('Draft not found');
//   }
//   const socialDoc = await SocialModel().findById(draft.docId);
//   if (!socialDoc) {
//     throw new NotFoundException('Draft document not found');
//   }

//   const markdown = (
//     structureToMarkdown(socialDoc.structure, {
//       socialId: socialDoc._id.toString(),
//       baseUrl:
//         env('NODE_ENV') === 'production'
//           ? 'https://www.boutlet.io'
//           : 'http://localhost:3001',
//     }) || ''
//   ).trim();
//   if (markdown.length === 0) {
//     throw new ForbiddenException('Cannot create empty social post');
//   }
//   const mentionIds = extractMentionIds(markdown);
//   const mentionHandles = mentionIds.map((id) => id.toLowerCase());
//   const hash = sha256(`${userId}:${markdown}`).toString(); // 스팸 방지
//   const now = getNowUtc().toDate();

//   const existingHashSocial = await prisma.social.findFirst({
//     where: {
//       authorId: userId,
//       hash,
//       status: SocialStatus.published,
//     },
//   });
//   if (existingHashSocial) {
//     throw new ForbiddenException('You have already published this post');
//   }

//   // 소셜 문서 업데이트
//   socialDoc.hash = hash;
//   socialDoc.versionHash = hash;
//   socialDoc.publishedAt = now;
//   socialDoc.status = SocialStatusEnum.PUBLISHED;
//   await socialDoc.save();

//   // paywall contents 불러오기
//   const paywallContents = await SocialPaywallContentModel().find({
//     socialDocId: socialDoc._id,
//   });

//   // meilisearch 색인 추가/갱신용 데이터 준비
//   const listingsToIndex: any[] = [];

//   const social = await prisma.$transaction(async (tx) => {
//     const soc = await tx.social.update({
//       where: { id: socialId },
//       data: {
//         hash,
//         versionHash: hash,
//         status: SocialStatus.published,
//         publishedAt: now,
//       },
//     });
//     // paywallContents 있는 경우
//     if (paywallContents.length > 0) {
//       // 1) 소셜 구조에서 paywall block config를 key로 매핑
//       const blocks = (socialDoc.structure as SocialStructure)?.blocks ?? [];
//       const paywallByKey = new Map<string, PaywallBlock>();
//       for (const b of blocks as any[]) {
//         if (b?.type === 'paywall' && typeof b?.key === 'string') {
//           paywallByKey.set(b.key, b as PaywallBlock);
//         }
//       }
//       // 2) Listing upsert (중복 생성 방지)
//       // - internalPaywall listing은 (sourceType + socialDocId + paywallKey)로 1개가 정합
//       // - paywallContentDocId는 mongo doc id를 연결
//       await Promise.all(
//         paywallContents.map(async (pc) => {
//           const pw = paywallByKey.get(pc.key);
//           // paywallContent가 있는데 구조에 paywall block이 없으면 스킵/로그 (데이터 이상)
//           if (!pw) return;
//           // 제목/설명은 paywall config 우선, 없으면 socialDoc의 title/preview 같은 걸 fallback
//           const title =
//             (pw.config?.title ?? '').trim() ||
//             (socialDoc.title ?? '').trim() ||
//             undefined;
//           const description =
//             (pw.config?.contentDescription ?? '').trim() ||
//             (socialDoc.preview ?? '').trim() ||
//             undefined;
//           // 썸네일은 socialDoc.thumbnail 우선 (있으면)
//           const thumbnailUrl =
//             socialDoc.thumbnail?.largeUrl ??
//             socialDoc.thumbnail?.mediumUrl ??
//             socialDoc.thumbnail?.smallUrl ??
//             socialDoc.thumbnail?.originalUrl ??
//             undefined;
//           const thumbnailKey =
//             socialDoc.thumbnail?.largeKey ??
//             socialDoc.thumbnail?.mediumKey ??
//             socialDoc.thumbnail?.smallKey ??
//             socialDoc.thumbnail?.originalKey ??
//             undefined;
//           // Listing 생성/갱신
//           const listing = await tx.listing.upsert({
//             where: {
//               sourceType_socialDocId_paywallKey: {
//                 sourceType: 'internalPaywall',
//                 socialDocId: pc.socialDocId.toString(),
//                 paywallKey: pc.key,
//               },
//             },
//             create: {
//               sourceType: 'internalPaywall',
//               status: 'active',
//               // seller (internal)
//               sellerUserId: soc.authorId, // = userId
//               sellerWallet: pw.config?.payTo || undefined,
//               // price
//               priceAmount:
//                 pw.config?.price?.toString?.() ?? String(pw.config?.price ?? ''),
//               token: pw.config?.token ?? 'USDC',
//               network: pw.config?.network ?? undefined,
//               chain: networkToEip155(pw.config?.network) ?? undefined,
//               payTo: pw.config?.payTo ?? undefined,
//               // internal links
//               socialId: soc.id,
//               socialDocId: pc.socialDocId.toString(),
//               paywallKey: pc.key,
//               paywallContentDocId: pc._id.toString(),
//               // display
//               title,
//               description,
//               thumbnailKey,
//               thumbnailUrl,
//               // 판매 시작/종료는 지금은 미정이면 null
//               // saleStartsAt: null,
//               // saleEndsAt: null,
//             },
//             update: {
//               // publish 재실행/재발행 시 최신 값으로 덮어쓰기
//               status: 'active',
//               sellerUserId: soc.authorId,
//               sellerWallet: pw.config?.payTo || undefined,
//               priceAmount:
//                 pw.config?.price?.toString?.() ?? String(pw.config?.price ?? ''),
//               token: pw.config?.token ?? 'USDC',
//               network: pw.config?.network ?? undefined,
//               chain: networkToEip155(pw.config?.network) ?? undefined,
//               payTo: pw.config?.payTo ?? undefined,
//               socialId: soc.id,
//               paywallContentDocId: pc._id.toString(),
//               title,
//               description,
//               thumbnailKey,
//               thumbnailUrl,
//               // 판매 종료 관련 필드는 여기서 건드리지 않는 게 안전(운영 중이면 덮어쓰면 안 됨)
//               // maxSupply/saleEndsAt 등은 "상품 관리 UI"에서 바뀔 수 있으니까
//             },
//           });
//           // meilisearch 색인용 데이터 수집
//           listingsToIndex.push(listing);
//           // 3) 오너는 접근권한 생성
//           await tx.socialPaywallAccess.upsert({
//             where: {
//               userId_socialDocId_paywallKey: {
//                 userId,
//                 socialDocId: pc.socialDocId.toString(),
//                 paywallKey: pc.key,
//               },
//             },
//             create: {
//               userId,
//               socialId: soc.id,
//               socialDocId: pc.socialDocId.toString(),
//               paywallContentDocId: pc._id.toString(),
//               paywallKey: pc.key,
//               status: PaywallAccessStatus.active,
//               metadata: { isOwner: true },
//             },
//             update: {
//               // publish 재시도/재발행 시에도 안전
//               status: PaywallAccessStatus.active,
//               revokedAt: null,
//               expiresAt: null,
//               metadata: { isOwner: true },
//             },
//           });
//         }),
//       );
//     }
//     // 멘션 처리
//     if (mentionHandles.length > 0) {
//       const mentionedUsers = (
//         await tx.user.findMany({
//           where: {
//             handle: { in: mentionHandles },
//           },
//           select: { id: true },
//         })
//       ).filter(({ id }) => id !== userId); // 자기 자신 멘션 제외
//       if (mentionedUsers.length > 0) {
//         // 멘션 생성
//         const mentions = await Promise.all(
//           mentionedUsers.map(({ id }) =>
//             tx.socialMention.create({
//               data: {
//                 socialId: soc.id,
//                 mentionedUserId: id,
//               },
//             }),
//           ),
//         );
//         // 알림 생성
//         const notifications = await Promise.all(
//           mentions.map((mention) =>
//             tx.notification.create({
//               data: {
//                 recipientId: mention.mentionedUserId,
//                 actorId: userId,
//                 type: NotificationType.socialMention,
//                 socialId: soc.id,
//                 socialMentionId: mention.id,
//               },
//             }),
//           ),
//         );
//         await addQueue({
//           topic: StreamTopic.NOTIFICATION_NEW_MENTION_IN_SOCIAL,
//           data: {
//             notificationIds: notifications.map(({ id }) => id),
//           },
//         });
//       }
//     }
//     return soc;
//   });

//   // meilisearch 색인 추가
//   const searchableSocial: SearchableSocial = {
//     _id: socialDoc._id.toString(),
//     id: objectIdToNumber(socialDoc._id.toString()),
//     postId: social.id,
//     authorId: socialDoc.authorId,
//     type: socialDoc.type,
//     lang: socialDoc.lang,
//     visibility: socialDoc.visibility,
//     status: socialDoc.status,
//     publishedAt: socialDoc.publishedAt.getTime(),
//   };
//   await socialIndex.addDocuments([searchableSocial]);
//   if (listingsToIndex.length > 0) {
//     const docs = listingsToIndex.map((l) => toSearchableListing(l, now));
//     await listingIndex.addDocuments(docs);
//   }

//   // 작성한 소셜 포스트 큐에 추가
//   await addQueue({
//     topic: StreamTopic.WRITE_POST,
//     data: {
//       socialDocId: socialDoc._id.toString(),
//     },
//   });

//   const merged = {
//     ...social,
//     ...socialDoc,
//   };

//   return {
//     items: [merged],
//   } as unknown as Awaited<ReturnType<typeof searchSocials>>;
// };

// export const removeSocialDraft = async (socialId: string, userId: string) => {
//   const existing = await prisma.social.findUnique({
//     where: {
//       id: socialId,
//     },
//   });
//   if (!existing) {
//     throw new NotFoundException('Social post not found');
//   }
//   if (existing.authorId !== userId) {
//     throw new ForbiddenException('You do not have permission to delete this post');
//   }
//   await prisma.social.delete({
//     where: {
//       id: socialId,
//     },
//   });
//   await SocialModel().deleteOne({ _id: existing.docId });
//   // paywall content도 정리
//   await SocialPaywallContentModel().deleteMany({ socialDocId: existing.docId });

//   // 검색 색인에서 제거
//   // await socialIndex.deleteDocument(objectIdToNumber(existing.docId));

//   return {
//     items: [],
//   } as unknown as Awaited<ReturnType<typeof searchSocials>>;
// };
