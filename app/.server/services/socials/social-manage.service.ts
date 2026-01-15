import { NotificationType, Prisma, type Social, SocialStatus } from '@prisma/client';
import sha256 from 'crypto-js/sha256';

import type { SocialStructure } from '~/.server/db/mongoose/models/child-schemas/social-structure/social-structure';
import SocialModel, { type SearchableSocial } from '~/.server/db/mongoose/models/social';
import SocialPaywallContentModel from '~/.server/db/mongoose/models/social-paywall-content';
import prisma from '~/.server/db/prisma/prisma';
import { ForbiddenException, NotFoundException } from '~/.server/lib/exceptions';
import { socialIndex } from '~/.server/lib/meilisearch';
import { addQueue } from '~/.server/lib/stream/queue';
import { getNowUtc } from '~/.server/lib/utils';
import {
  SocialLang,
  SocialStatus as SocialStatusEnum,
  SocialType,
} from '~/common/constants';
import { StreamTopic } from '~/common/stream-topics';
import { structureToMarkdown } from '~/lib/social-note/parse-structure';
import type { PaywallExtracted } from '~/lib/social-note/types/social-block';
import { extractMentionIds, objectIdToNumber } from '~/lib/utils';

import type { searchSocials } from './socials.service';

// BigInt JSON 직렬화 처리
(BigInt.prototype as any).toJSON = function () {
  return this.toString();
};

interface PublishSocialArgs {
  userId: string;
  socialId: string;
}

export const publishSocial = async ({ userId, socialId }: PublishSocialArgs) => {
  const [user, draft] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    }),
    prisma.social.findUnique({
      where: { id: socialId },
      select: { id: true, docId: true },
    }),
  ]);
  if (!user) {
    throw new NotFoundException('User not found');
  }
  if (!draft) {
    throw new NotFoundException('Draft not found');
  }
  const socialDoc = await SocialModel().findById(draft.docId);
  if (!socialDoc) {
    throw new NotFoundException('Draft document not found');
  }

  const markdown = (structureToMarkdown(socialDoc.structure) || '').trim();
  if (markdown.length === 0) {
    throw new ForbiddenException('Cannot create empty social post');
  }
  const mentionIds = extractMentionIds(markdown);
  const mentionHandles = mentionIds.map((id) => id.toLowerCase());
  const hash = sha256(`${userId}:${markdown}`).toString(); // 스팸 방지
  const now = getNowUtc().toDate();

  const existingHashSocial = await prisma.social.findFirst({
    where: {
      authorId: userId,
      hash,
      status: SocialStatus.published,
    },
  });
  if (existingHashSocial) {
    throw new ForbiddenException('You have already published this post');
  }

  // 소셜 문서 업데이트
  socialDoc.hash = hash;
  socialDoc.versionHash = hash;
  socialDoc.publishedAt = now;
  socialDoc.status = SocialStatusEnum.PUBLISHED;
  await socialDoc.save();

  const social = await prisma.$transaction(async (tx) => {
    const soc = await tx.social.update({
      where: { id: socialId },
      data: {
        hash,
        versionHash: hash,
        status: SocialStatus.published,
        publishedAt: now,
      },
    });
    // 멘션 처리
    if (mentionHandles.length > 0) {
      const mentionedUsers = (
        await tx.user.findMany({
          where: {
            handle: { in: mentionHandles },
          },
          select: { id: true },
        })
      ).filter(({ id }) => id !== userId); // 자기 자신 멘션 제외
      if (mentionedUsers.length > 0) {
        // 멘션 생성
        const mentions = await Promise.all(
          mentionedUsers.map(({ id }) =>
            tx.socialMention.create({
              data: {
                socialId: soc.id,
                mentionedUserId: id,
              },
            }),
          ),
        );
        // 알림 생성
        const notifications = await Promise.all(
          mentions.map((mention) =>
            tx.notification.create({
              data: {
                recipientId: mention.mentionedUserId,
                actorId: userId,
                type: NotificationType.socialMention,
                socialId: soc.id,
                socialMentionId: mention.id,
              },
            }),
          ),
        );
        await addQueue({
          topic: StreamTopic.NOTIFICATION_NEW_MENTION_IN_SOCIAL,
          data: {
            notificationIds: notifications.map(({ id }) => id),
          },
        });
      }
    }
    return soc;
  });

  const searchableSocial: SearchableSocial = {
    _id: socialDoc._id.toString(),
    id: objectIdToNumber(socialDoc._id.toString()),
    postId: social.id,
    authorId: socialDoc.authorId,
    type: socialDoc.type,
    lang: socialDoc.lang,
    visibility: socialDoc.visibility,
    status: socialDoc.status,
    publishedAt: socialDoc.publishedAt.getTime(),
  };
  await socialIndex.addDocuments([searchableSocial]);

  // 작성한 소셜 포스트 큐에 추가
  await addQueue({
    topic: StreamTopic.WRITE_POST,
    data: {
      socialDocId: socialDoc._id.toString(),
    },
  });

  const merged = {
    ...social,
    ...socialDoc,
  };

  return {
    items: [merged],
  } as unknown as Awaited<ReturnType<typeof searchSocials>>;
};

interface SaveSocialDraftArgs {
  userId: string;
  structure: SocialStructure;
  paywallContents?: PaywallExtracted[];
  lang: string;
  socialId?: string;
}

export const saveSocialDraft = async ({
  userId,
  structure,
  paywallContents,
  lang,
  socialId,
}: SaveSocialDraftArgs) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  if (!user) {
    throw new NotFoundException('User not found');
  }
  // socialId가 있으면 수정 권한 체크
  let existing: Social = null;
  if (socialId) {
    existing = await prisma.social.findUnique({
      where: {
        id: socialId,
        status: SocialStatus.draft, // draft 상태인 것만 save 허용
      },
    });
    if (!existing) {
      throw new NotFoundException('Social post not found');
    }
    if (existing.authorId !== userId) {
      throw new ForbiddenException('You do not have permission to edit this post');
    }
  }

  const markdown = (structureToMarkdown(structure) || '').trim();
  const hash = `${userId}:__DRAFT__`; // draft 상태 해시
  const versionHash = sha256(`${userId}:${markdown}`).toString();

  const socialDoc = !socialId
    ? await SocialModel().create({
        authorId: userId,
        type: SocialType.POST,
        hash,
        versionHash,
        lang,
        markdown,
        structure,
        status: SocialStatus.draft,
      })
    : await SocialModel().findOne({
        _id: existing.docId,
        authorId: userId,
        status: SocialStatus.draft,
      });

  // 업데이트인 경우 structure 머지
  // TODO: ObjectId 유지 등 BlockNote와 추가적인 동기화 작업 필요
  if (socialId) {
    socialDoc.structure.blocks = structure.blocks.map((newBlock) => {
      socialDoc.markdown = [markdown];
      socialDoc.lang = lang as SocialLang;
      // 이미지 블록인 경우
      if (newBlock.type === 'image') {
        const existingBlock = socialDoc.structure.blocks.find(
          (b) => (b as any).image?.originalUrl === (newBlock as any).image?.originalUrl,
        );
        return existingBlock
          ? {
              ...newBlock,
              image: {
                ...(existingBlock as any).image,
                ...(newBlock as any).image,
              },
              createdAt: (existingBlock as any).createdAt,
            }
          : newBlock;
      }
      return newBlock;
    });
  }

  // * paywallContents 처리
  if (paywallContents && paywallContents.length > 0) {
    const pw = Array.isArray(paywallContents) ? paywallContents : [];

    // 현재 구조에 존재하는 paywall key들(본문 structure 기준)
    const paywallBlocks = (socialDoc.structure?.blocks ?? []).filter(
      (b: any) => b?.type === 'paywall' && typeof b?.key === 'string' && b.key.length > 0,
    ) as any[];

    const paywallKeysInDoc = new Set<string>(paywallBlocks.map((b) => b.key));

    // 요청으로 들어온 paywallContents 중, 실제 문서에 존재하는 key만 반영
    const incomingByKey = new Map<string, PaywallExtracted>();
    for (const item of pw) {
      if (!item?.key || typeof item.key !== 'string') continue;
      if (!paywallKeysInDoc.has(item.key)) continue; // 문서에 없는 키는 무시(안전)
      incomingByKey.set(item.key, item);
    }

    const keysToUpsert = [...incomingByKey.keys()];

    // 1) 문서에서 제거된 paywall key에 대한 paywall content 정리
    //    (doc에는 paywall block이 있는데 paywallContents가 누락된 경우를 대비해 "payload 기준"이 아니라 "doc 기준"으로 정리하지 않음)
    //    → 여기서는 "payload에 없고 doc에도 없는" 것만 제거하면 안전하지만,
    //      사용자가 paywall을 삭제한 경우: doc에서 key가 빠지므로 below로 제거됨.
    await SocialPaywallContentModel().deleteMany({
      socialDocId: socialDoc._id,
      key: { $nin: [...paywallKeysInDoc] }, // doc에 없는 키는 삭제
    });

    // 2) upsert (socialDocId + key unique)
    const upserted = new Map<string, any>(); // key -> doc
    for (const key of keysToUpsert) {
      const item = incomingByKey.get(key)!;

      const doc = await SocialPaywallContentModel().findOneAndUpdate(
        { socialDocId: socialDoc._id, key },
        {
          $set: {
            socialDocId: socialDoc._id,
            key,
            structure: item.structure,
            updatedAt: new Date(),
          },
          $setOnInsert: {
            createdAt: new Date(),
          },
        },
        { new: true, upsert: true },
      );

      upserted.set(key, doc);
    }

    // 3) 본문 paywall block에 contentRef 매핑(업서트된 것만)
    //    또한 config는 structure 기준(paywall block)이 source of truth가 되도록 유지하고 싶으면
    //    여기서 굳이 덮어쓰지 않아도 됨. (아래는 "업서트된 contentRef만" 채우는 형태)
    socialDoc.structure.blocks = (socialDoc.structure?.blocks ?? []).map((b: any) => {
      if (b?.type !== 'paywall') return b;
      const key = b?.key;
      if (!key || typeof key !== 'string') return b;

      const content = upserted.get(key);
      if (!content?._id) {
        // paywallContents가 안 온 경우 contentRef 제거(선택)
        // return { ...b, contentRef: undefined };
        return b;
      }

      b.set('contentRef', content._id);
      return b;
    });
  }

  const imageBlocks = socialDoc.structure.blocks
    .filter((b: any) => b?.type === 'image')
    .map((b: any, idx: number) => ({
      block: b,
      blockId: b._id?.toString?.() as string | undefined,
      order: idx,
      // 현재 mongoose image 구조 안에 있을 수 있는 힌트들
      originalUrl: b.image?.originalUrl as string | undefined,
      // 파생 url이 이미 들어있을 수도 있음
      urls: [
        b.image?.originalUrl,
        b.image?.xLargeUrl,
        b.image?.largeUrl,
        b.image?.mediumUrl,
        b.image?.smallUrl,
        b.image?.previewUrl,
      ].filter(Boolean) as string[],
      keys: [
        b.image?.originalKey,
        b.image?.xLargeKey,
        b.image?.largeKey,
        b.image?.mediumKey,
        b.image?.smallKey,
        b.image?.previewKey,
      ].filter(Boolean) as string[],
    }))
    .filter((x) => x.blockId);

  if (imageBlocks.length > 0) {
    // 4) SocialImage 빌더
    const buildSocialImage = (file: any) => {
      const d = Array.isArray(file.derivedFiles) ? file.derivedFiles : [];
      const pick = (type: string) => d.find((x: any) => x.type === type);
      const small = pick('small');
      const medium = pick('medium');
      const large = pick('large');
      const xlarge = pick('xlarge');
      const preview = pick('preview');
      const thumb = pick('thumbnail');
      const contentType = file.mimeType ?? 'application/octet-stream';
      return {
        isPublic: file.visibility === 'public',
        contentType,
        originalKey: file.key ?? undefined,
        originalUrl: file.url ?? undefined,
        width: file.width ?? undefined,
        height: file.height ?? undefined,
        bytes: file.bytes ? Number(file.bytes) : undefined, // SocialImage에 bytes가 있으면 사용
        blurhash: file.blurhash ?? undefined,
        dominantColorHex: file.dominantColorHex ?? undefined,
        smallKey: small?.key ?? undefined,
        smallUrl: small?.url ?? undefined,
        mediumKey: medium?.key ?? undefined,
        mediumUrl: medium?.url ?? undefined,
        largeKey: large?.key ?? undefined,
        largeUrl: large?.url ?? undefined,
        xLargeKey: xlarge?.key ?? undefined,
        xLargeUrl: xlarge?.url ?? undefined,
        previewKey: preview?.key ?? thumb?.key ?? undefined,
        previewUrl: preview?.url ?? thumb?.url ?? undefined,
      };
    };

    // 5) imageBlocks 각각에 대해 UserFile 매칭 → attachment 생성
    const attachmentsToCreate: Array<{
      docNodeId: string;
      userFileId: string;
      role: any;
      order: number;
      snapshot: any;
    }> = [];

    for (const ib of imageBlocks) {
      if (ib.block.image.blurhash) continue;
      const userFile = await prisma.userFile.findFirst({
        where: {
          userId,
          OR: [
            // URL 매칭
            ...(ib.urls.length > 0
              ? ib.urls.map((u) => ({
                  url: u,
                }))
              : []),
            // key 매칭
            ...(ib.keys.length > 0
              ? ib.keys.map((k) => ({
                  key: k,
                }))
              : []),
          ],
        },
        include: {
          derivedFiles: true,
        },
      });
      if (!userFile) {
        // 매칭 실패면 스킵 (또는 throw로 강제)
        continue;
      }
      const docNodeId = ib.blockId!;
      // 구조 보강: mongoose SocialImage로 채움
      ib.block.image = buildSocialImage(userFile);
      // attachment 생성 데이터 준비
      attachmentsToCreate.push({
        docNodeId,
        userFileId: userFile.id,
        role: 'inline',
        order: ib.order,
        snapshot: {
          // "게시 시점 스냅샷"으로 고정하고 싶으면 충분히 담아두기
          kind: 'image',
          userFileId: userFile.id,
          key: userFile.key,
          url: userFile.url,
          width: userFile.width,
          height: userFile.height,
          mimeType: userFile.mimeType,
          blurhash: userFile.blurhash,
          dominantColorHex: userFile.dominantColorHex,
          derivatives: (userFile.derivedFiles ?? []).map((d: any) => ({
            type: d.type,
            key: d.key,
            url: d.url,
            width: d.width,
            height: d.height,
            mimeType: d.mimeType,
            bytes: d.bytes,
          })),
        },
      });
    }

    // 6) prisma 트랜잭션에서 SocialAttachment 생성: 중복 방지 위해 upsert/unique 전략 필요
    if (attachmentsToCreate.length > 0) {
      // 기존 order attachment 정리
      await prisma.socialAttachment.deleteMany({
        where: {
          socialId: socialId ?? undefined,
          docNodeId: {
            in: attachmentsToCreate.map((a) => a.docNodeId),
          },
        },
      });
      // 신규 생성
      await prisma.socialAttachment.createMany({
        data: attachmentsToCreate.map((a) => ({
          socialId,
          userFileId: a.userFileId,
          role: a.role,
          order: a.order,
          docNodeId: a.docNodeId,
          snapshot: a.snapshot as Prisma.JsonObject,
        })),
        skipDuplicates: true,
      });
    }
  }

  await socialDoc.save();

  const social = !socialId
    ? await prisma.social.create({
        data: {
          authorId: userId,
          docId: socialDoc._id.toString(),
          hash,
          versionHash,
          hasPaywallBlock: paywallContents && paywallContents.length > 0,
          status: SocialStatus.draft,
        },
      })
    : await prisma.social.update({
        where: { id: socialId },
        data: {
          versionHash,
          hasPaywallBlock: paywallContents && paywallContents.length > 0,
        },
      });

  // save는 검색 색인에 반영하지 않음
  const merged = {
    ...social,
    ...socialDoc,
  };

  return {
    items: [merged],
  } as unknown as Awaited<ReturnType<typeof searchSocials>>;
};

export const removeSocialDraft = async (socialId: string, userId: string) => {
  const existing = await prisma.social.findUnique({
    where: {
      id: socialId,
    },
  });
  if (!existing) {
    throw new NotFoundException('Social post not found');
  }
  if (existing.authorId !== userId) {
    throw new ForbiddenException('You do not have permission to delete this post');
  }
  await prisma.social.delete({
    where: {
      id: socialId,
    },
  });
  await SocialModel().deleteOne({ _id: existing.docId });
  // paywall content도 정리
  await SocialPaywallContentModel().deleteMany({ socialDocId: existing.docId });

  // 검색 색인에서 제거
  // await socialIndex.deleteDocument(objectIdToNumber(existing.docId));

  return {
    items: [],
  } as unknown as Awaited<ReturnType<typeof searchSocials>>;
};
