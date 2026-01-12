import { NotificationType, Prisma, type Social, SocialStatus } from '@prisma/client';
import sha256 from 'crypto-js/sha256';

import type { SocialStructure } from '~/.server/db/mongoose/models/child-schemas/social-structure/social-structure';
import SocialModel, { type SearchableSocial } from '~/.server/db/mongoose/models/social';
import prisma from '~/.server/db/prisma/prisma';
import { ForbiddenException, NotFoundException } from '~/.server/lib/exceptions';
import { socialIndex } from '~/.server/lib/meilisearch';
import { addQueue } from '~/.server/lib/stream/queue';
import { getNowUtc } from '~/.server/lib/utils';
import { SocialStatus as SocialStatusEnum, SocialType } from '~/common/constants';
import { StreamTopic } from '~/common/stream-topics';
import { structureToMarkdown } from '~/lib/social-note/parse-structure';
import { extractMentionIds, objectIdToNumber } from '~/lib/utils';

import type { searchSocials } from './socials.service';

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
  lang: string;
  socialId?: string;
}

export const saveSocialDraft = async ({
  userId,
  structure,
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
    : await SocialModel().findOneAndUpdate(
        { _id: existing.docId, authorId: userId },
        {
          $set: {
            versionHash,
            markdown,
            structure,
          },
        },
        { new: true },
      );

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
    const userFiles = await prisma.userFile.findMany({
      where: {
        userId,
        kind: 'image',
        status: 'ready', // 필요하면 uploaded/processing도 포함
        deletedAt: null,
      },
      select: {
        id: true,
        key: true,
        url: true,
        mimeType: true,
        bytes: true,
        width: true,
        height: true,
        blurhash: true,
        dominantColorHex: true,
        visibility: true,
        derivedFiles: {
          select: {
            type: true,
            key: true,
            url: true,
            width: true,
            height: true,
            mimeType: true,
            bytes: true,
          },
        },
      },
    });

    // 3) 빠른 매칭을 위한 인덱스(Map) 만들기
    const fileByUrl = new Map<string, (typeof userFiles)[number]>();
    const fileByKey = new Map<string, (typeof userFiles)[number]>();
    for (const f of userFiles) {
      if (f.url) fileByUrl.set(f.url, f);
      if (f.key) fileByKey.set(f.key, f);
      for (const d of f.derivedFiles ?? []) {
        if (d.url) fileByUrl.set(d.url, f);
        if (d.key) fileByKey.set(d.key, f);
      }
    }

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

    // 5) imageBlocks 각각에 대해 UserFile 매칭 → attachment 생성(트랜잭션에서)
    //    + 구조 image 메타도 보강
    //    여기서는 "매칭 결과"만 모아두고, prisma 트랜잭션에서 createMany 하는 방식이 안전
    const attachmentsToCreate: Array<{
      docNodeId: string;
      userFileId: string;
      role: any;
      order: number;
      snapshot: any;
    }> = [];

    for (const ib of imageBlocks) {
      const docNodeId = ib.blockId!;
      let matched: (typeof userFiles)[number] | undefined;
      // (A) url 기반 매칭
      for (const u of ib.urls) {
        matched = fileByUrl.get(u);
        if (matched) break;
      }
      // (B) key 기반 매칭
      if (!matched) {
        for (const k of ib.keys) {
          matched = fileByKey.get(k);
          if (matched) break;
        }
      }
      // 매칭 실패면 스킵 (또는 throw로 강제)
      if (!matched) continue;
      // 구조 보강: mongoose SocialImage로 채움
      ib.block.image = buildSocialImage(matched);
      // attachment 생성 데이터 준비
      attachmentsToCreate.push({
        docNodeId,
        userFileId: matched.id,
        role: 'inline',
        order: ib.order,
        snapshot: {
          // "게시 시점 스냅샷"으로 고정하고 싶으면 충분히 담아두기
          kind: 'image',
          userFileId: matched.id,
          key: matched.key,
          url: matched.url,
          width: matched.width,
          height: matched.height,
          mimeType: matched.mimeType,
          blurhash: matched.blurhash,
          dominantColorHex: matched.dominantColorHex,
          derivatives: (matched.derivedFiles ?? []).map((d: any) => ({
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
    // 6) 구조를 먼저 저장(보강된 image 메타 반영)
    await socialDoc.save();

    // 7) prisma 트랜잭션에서 SocialAttachment 생성: 중복 방지 위해 upsert/unique 전략 필요
    //    (docNodeId + socialId + userFileId unique가 없어서, 동일 publish 재시도 방어 필요)
    //    simplest: 기존 attachments 먼저 삭제/정리하거나, createMany skipDuplicates(지원 시) 사용
    if (attachmentsToCreate.length > 0) {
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

  const social = !socialId
    ? await prisma.social.create({
        data: {
          authorId: userId,
          docId: socialDoc._id.toString(),
          hash,
          versionHash,
          status: SocialStatus.draft,
        },
      })
    : await prisma.social.update({
        where: { id: socialId },
        data: {
          versionHash,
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

  // 검색 색인에서 제거
  // await socialIndex.deleteDocument(objectIdToNumber(existing.docId));

  return {
    items: [],
  } as unknown as Awaited<ReturnType<typeof searchSocials>>;
};
