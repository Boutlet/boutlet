// import { type Prisma, UserFileVisibility } from '@prisma/client';

// import { prisma } from '~/.server/db/prisma/prisma';

// export const buildSocialImage = (file: any) => {
//   const d = Array.isArray(file.derivedFiles) ? file.derivedFiles : [];
//   const pick = (type: string) => d.find((x: any) => x.type === type);
//   const small = pick('small');
//   const medium = pick('medium');
//   const large = pick('large');
//   const xlarge = pick('xlarge');
//   const preview = pick('preview');
//   const thumb = pick('thumbnail');
//   const contentType = file.mimeType ?? 'application/octet-stream';
//   return {
//     isPublic: file.visibility === 'public',
//     contentType,
//     originalKey: file.key ?? undefined,
//     originalUrl: file.url ?? undefined,
//     width: file.width ?? undefined,
//     height: file.height ?? undefined,
//     bytes: file.bytes ? Number(file.bytes) : undefined, // SocialImage에 bytes가 있으면 사용
//     blurhash: file.blurhash ?? undefined,
//     dominantColorHex: file.dominantColorHex ?? undefined,
//     smallKey: small?.key ?? undefined,
//     smallUrl: small?.url ?? undefined,
//     mediumKey: medium?.key ?? undefined,
//     mediumUrl: medium?.url ?? undefined,
//     largeKey: large?.key ?? undefined,
//     largeUrl: large?.url ?? undefined,
//     xLargeKey: xlarge?.key ?? undefined,
//     xLargeUrl: xlarge?.url ?? undefined,
//     previewKey: preview?.key ?? thumb?.key ?? undefined,
//     previewUrl: preview?.url ?? thumb?.url ?? undefined,
//   };
// };

// interface MatchSocialImageBlocksArgs {
//   blocks: any[];
//   userId: string;
//   socialId?: string;
//   isProtected?: boolean;
// }

// export const matchSocialImageBlocks = async ({
//   blocks,
//   userId,
//   socialId,
//   isProtected = false,
// }: MatchSocialImageBlocksArgs) => {
//   // 유료 블럭 이미지 처리
//   const imageBlocks = blocks
//     .filter((b: any) => b?.type === 'image')
//     .map((b: any, idx: number) => ({
//       block: b,
//       blockId: b._id?.toString?.() as string | undefined,
//       order: idx,
//       // 현재 mongoose image 구조 안에 있을 수 있는 힌트들
//       originalUrl: b.image?.originalUrl as string | undefined,
//       // 파생 url이 이미 들어있을 수도 있음
//       urls: [
//         b.image?.originalUrl,
//         b.image?.xLargeUrl,
//         b.image?.largeUrl,
//         b.image?.mediumUrl,
//         b.image?.smallUrl,
//         b.image?.previewUrl,
//       ].filter(Boolean) as string[],
//       keys: [
//         b.image?.originalKey,
//         b.image?.xLargeKey,
//         b.image?.largeKey,
//         b.image?.mediumKey,
//         b.image?.smallKey,
//         b.image?.previewKey,
//       ].filter(Boolean) as string[],
//     }))
//     .filter((x) => x.blockId);
//   if (imageBlocks.length > 0) {
//     // 5) imageBlocks 각각에 대해 UserFile 매칭 → attachment 생성
//     const attachmentsToCreate: Array<{
//       docNodeId: string;
//       userFileId: string;
//       role: any;
//       order: number;
//       snapshot: any;
//     }> = [];

//     for (const ib of imageBlocks) {
//       if (ib.block.image.blurhash) continue;
//       const userFile = await prisma.userFile.findFirst({
//         where: {
//           userId,
//           OR: [
//             // URL 매칭
//             ...(ib.urls.length > 0
//               ? ib.urls.map((u) => ({
//                   url: u,
//                 }))
//               : []),
//             // key 매칭
//             ...(ib.keys.length > 0
//               ? ib.keys.map((k) => ({
//                   key: k,
//                 }))
//               : []),
//           ],
//         },
//         include: {
//           derivedFiles: true,
//         },
//       });
//       if (!userFile) {
//         // 매칭 실패면 스킵 (또는 throw로 강제)
//         continue;
//       }
//       // 보호 설정 업데이트
//       await prisma.userFile.update({
//         where: { id: userFile.id },
//         data: {
//           visibility: isProtected
//             ? UserFileVisibility.protected
//             : UserFileVisibility.public,
//         },
//       });
//       const docNodeId = ib.blockId!;
//       // 구조 보강: mongoose SocialImage로 채움
//       ib.block.image = buildSocialImage(userFile);
//       // attachment 생성 데이터 준비
//       if (!docNodeId) continue;
//       attachmentsToCreate.push({
//         docNodeId,
//         userFileId: userFile.id,
//         role: 'inline',
//         order: ib.order,
//         snapshot: {
//           // "게시 시점 스냅샷"으로 고정하고 싶으면 충분히 담아두기
//           kind: 'image',
//           userFileId: userFile.id,
//           key: userFile.key,
//           url: userFile.url,
//           width: userFile.width,
//           height: userFile.height,
//           mimeType: userFile.mimeType,
//           blurhash: userFile.blurhash,
//           dominantColorHex: userFile.dominantColorHex,
//           derivatives: (userFile.derivedFiles ?? []).map((d: any) => ({
//             type: d.type,
//             key: d.key,
//             url: d.url,
//             width: d.width,
//             height: d.height,
//             mimeType: d.mimeType,
//             bytes: d.bytes,
//           })),
//         },
//       });
//     }

//     // 6) prisma 트랜잭션에서 SocialAttachment 생성: 중복 방지 위해 upsert/unique 전략 필요
//     if (attachmentsToCreate.length > 0) {
//       // 기존 order attachment 정리
//       await prisma.socialAttachment.deleteMany({
//         where: {
//           socialId: socialId ?? undefined,
//           docNodeId: {
//             in: attachmentsToCreate.map((a) => a.docNodeId),
//           },
//         },
//       });
//       // 신규 생성
//       await prisma.socialAttachment.createMany({
//         data: attachmentsToCreate.map((a) => ({
//           socialId,
//           userFileId: a.userFileId,
//           role: a.role,
//           order: a.order,
//           docNodeId: a.docNodeId,
//           snapshot: a.snapshot as Prisma.JsonObject,
//         })),
//         skipDuplicates: true,
//       });
//     }
//   }
//   return blocks;
// };
