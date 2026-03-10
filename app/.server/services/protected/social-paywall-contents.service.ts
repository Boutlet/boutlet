// import {
//   ListingEndReason,
//   ListingStatus,
//   PayerKind,
//   PaymentMethod,
//   PaymentStatus,
//   PaymentTargetType,
//   PaywallAccessStatus,
// } from '@prisma/client';

// import type { SocialStructure } from '~/.server/db/mongoose/models/child-schemas/social-structure/social-structure';
// import SocialModel from '~/.server/db/mongoose/models/social';
// import SocialPaywallContentModel, {
//   type SocialPaywallContent,
// } from '~/.server/db/mongoose/models/social-paywall-content';
// import { prisma } from '~/.server/db/prisma/prisma';
// import { NotFoundException } from '~/.server/lib/exceptions';
// import { toJson } from '~/.server/lib/utils';
// import { PROTECTED_RESOURCE_TTL_SEC } from '~/common/config';
// import type { Lean } from '~/common/types';
// import type { PaywallBlock } from '~/lib/social-note/types/social-block';

// import { signProtectedImagesInPaywallContents } from '../socials/utils/paywall-signed-url';
// import {
//   makeRequirements,
//   makeRequirementsHeader,
//   settlePayment,
// } from '../x402/x402.service';

// interface ProtectedPaywallContentArgs {
//   userId: string;
//   socialDocId: string;
//   key: string;
//   paymentHeader?: string;
// }

// export const protectedPaywallContent = async ({
//   userId,
//   socialDocId,
//   key,
//   paymentHeader,
// }: ProtectedPaywallContentArgs) => {
//   const [user, socialDoc, socialPost, paywallContentExists] = await Promise.all([
//     prisma.user.findUnique({
//       where: { id: userId },
//       select: { id: true },
//     }),
//     SocialModel().findById(socialDocId),
//     prisma.social.findFirst({
//       where: { docId: socialDocId },
//     }),
//     SocialPaywallContentModel().exists({
//       socialDocId,
//       key,
//     }),
//   ]);
//   if (!user) {
//     throw new NotFoundException('User not found');
//   }
//   if (!socialDoc) {
//     throw new NotFoundException('Social document not found');
//   }
//   if (!socialPost) {
//     throw new NotFoundException('Social post not found');
//   }
//   if (!paywallContentExists) {
//     throw new NotFoundException('Paywall content not found');
//   }

//   const paywall = (socialDoc.structure as SocialStructure).blocks.find(
//     (b) => b.type === 'paywall' && b.key === key,
//   ) as PaywallBlock;
//   if (!paywall) {
//     throw new NotFoundException('Paywall block not found in social structure');
//   }

//   const paywallContent = await SocialPaywallContentModel()
//     .findOne({
//       socialDocId,
//       key,
//     })
//     .lean<Lean<SocialPaywallContent>>();
//   if (!paywallContent) {
//     throw new NotFoundException('Paywall content not found after payment');
//   }

//   // * Paywall Access 체크해서 있으면 바로 컨텐츠 반환
//   const paywallAccess = await prisma.socialPaywallAccess.findFirst({
//     where: {
//       userId,
//       socialDocId,
//       paywallKey: key,
//       status: PaywallAccessStatus.active,
//       grantedAt: { lte: new Date() },
//       OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
//     },
//   });
//   if (paywallAccess) {
//     await signProtectedImagesInPaywallContents(
//       [paywallContent],
//       PROTECTED_RESOURCE_TTL_SEC,
//     );
//     return toJson(paywallContent);
//   }

//   // 결제 요구사항
//   const { requirement, config } = await makeRequirements({
//     network: paywall.config.network,
//     price: paywall.config.price.toString(),
//     payTo: paywall.config.payTo,
//   });

//   // * 결제 헤더가 없는 경우 402 Payment Required 응답
//   if (!paymentHeader) {
//     console.info('💳 No payment provided, returning 402 Payment Required');
//     const requirementsHeader = await makeRequirementsHeader(requirement, config);
//     return toJson(
//       {
//         error: 'Payment Required',
//         message: 'This endpoint requires payment',
//       },
//       {
//         status: 402,
//         headers: { 'PAYMENT-REQUIRED': requirementsHeader },
//       },
//     );
//   }

//   // * 결제 서명 헤더 있는 경우
//   const paymentPayload = JSON.parse(
//     Buffer.from(paymentHeader, 'base64').toString('utf-8'),
//   );
//   const { result, settlementHeader } = await settlePayment({
//     payload: paymentPayload,
//     requirement,
//   });

//   // 결제 데이터 처리 -> paywall access 생성
//   await prisma.$transaction(async (tx) => {
//     const now = new Date();

//     // Listing 조회 (internal paywall 기준)
//     const listing = await tx.listing.findFirst({
//       where: {
//         // internal만 카운트/연결하려면 sourceType 조건 추가 가능
//         sourceType: 'internalPaywall',
//         socialDocId,
//         paywallKey: key,
//         // 또는 paywallContentDocId: paywallContent._id.toString(),
//       },
//       select: {
//         id: true,
//         status: true,
//         maxSupply: true,
//         soldCount: true,
//         saleStartsAt: true,
//         saleEndsAt: true,
//       },
//     });
//     let listingId: string | undefined = undefined;
//     if (listing) {
//       // 상태/기간 체크를 DB updateMany 조건으로 "원자적으로" 처리
//       // (read 후 update는 레이스가 생기기 쉬움)
//       const maxSupply = listing.maxSupply; // number | null
//       const updated = await tx.listing.updateMany({
//         where: {
//           id: listing.id,
//           status: ListingStatus.active,
//           AND: [
//             // 시작시간: null 이면 제한 없음, 있으면 now 이후만
//             { OR: [{ saleStartsAt: null }, { saleStartsAt: { lte: now } }] },
//             // 종료시간: null 이면 제한 없음, 있으면 now 이전(=아직 안 끝남)
//             { OR: [{ saleEndsAt: null }, { saleEndsAt: { gt: now } }] },
//             // 수량 제한: maxSupply null이면 무제한, 있으면 soldCount < maxSupply
//             {
//               OR: [
//                 { maxSupply: null },
//                 ...(maxSupply == null ? [] : [{ soldCount: { lt: maxSupply } }]),
//               ],
//             },
//           ],
//         },
//         data: { soldCount: { increment: 1 } },
//       });
//       if (updated.count !== 1) {
//         // 여기서 결제는 이미 settlePayment까지 성공한 상태라
//         // "판매 조건 불가"면 운영상 환불/취소 처리가 필요할 수 있음.
//         // MVP에선 409로 막고 settlePayment를 이 트랜잭션 전에 하지 않는 구조가 더 안전하지만,
//         // 현재 구조를 유지한다면 최소한 명확히 실패를 반환해야 함.
//         // TODO: 예약 결제 블로킹으로 관련 문제 해결 고려
//         throw new Error('LISTING_NOT_AVAILABLE'); // 상위에서 409 처리 권장
//       }
//       listingId = listing.id;
//       // (선택) 만약 방금 increment로 soldCount가 maxSupply에 도달했으면 soldout 마킹
//       // DB에서 soldCount를 다시 읽는 비용이 싫으면, ">= maxSupply-1" 케이스에서만 추가 쿼리
//       if (listing.maxSupply != null && listing.soldCount + 1 >= listing.maxSupply) {
//         await tx.listing.update({
//           where: { id: listing.id },
//           data: { status: ListingStatus.soldout, endReason: ListingEndReason.soldout },
//         });
//       }
//     }

//     // Payment 생성 (listingId 연결)
//     const payment = await tx.payment.create({
//       data: {
//         userId,
//         payerKind: PayerKind.user, // (외부 결제면 여기 달라짐)
//         method: PaymentMethod.x402,
//         status: PaymentStatus.succeeded,
//         targetType: PaymentTargetType.socialPaywallContent,
//         targetId: paywallContent._id.toString(),
//         listingId,
//         socialId: socialPost.id,
//         socialDocId,
//         paywallKey: key,
//         amount: paywall.config.price,
//         token: 'USDC',
//         network: paywall.config.network,
//         payTo: paywall.config.payTo,
//         sellerUserId: socialPost.authorId,
//         raw: result, // 결제 증빙은 payment.raw에도 같이 저장해두면 추적이 쉬움
//       },
//     });
//     // SocialPaywallAccess 생성/업데이트
//     await tx.socialPaywallAccess.upsert({
//       where: {
//         userId_socialDocId_paywallKey: {
//           userId,
//           socialDocId,
//           paywallKey: key,
//         },
//       },
//       create: {
//         userId,
//         socialId: socialPost.id,
//         socialDocId,
//         paywallContentDocId: paywallContent._id.toString(),
//         paywallKey: key,
//         paymentId: payment.id,
//         status: PaywallAccessStatus.active,
//         grantedAt: new Date(),
//         metadata: result,
//       },
//       update: {
//         // 이미 owner 권한이 있던 경우도 포함
//         paymentId: payment.id,
//         status: PaywallAccessStatus.active,
//         revokedAt: null,
//         expiresAt: null,
//         metadata: result,
//       },
//     });
//   });

//   await signProtectedImagesInPaywallContents(
//     [paywallContent],
//     PROTECTED_RESOURCE_TTL_SEC,
//   );
//   return toJson(paywallContent, {
//     status: 200,
//     headers: { 'PAYMENT-RESPONSE': settlementHeader },
//   });
// };
