import { NotificationType, Prisma, type Social, SocialStatus } from '@prisma/client';
import sha256 from 'crypto-js/sha256';

import type { SocialStructure } from '~/.server/db/mongoose/models/child-schemas/social-structure/social-structure';
import SocialModel, { type SearchableSocial } from '~/.server/db/mongoose/models/social';
import prisma from '~/.server/db/prisma/prisma';
import { ForbiddenException, NotFoundException } from '~/.server/lib/exceptions';
import { socialIndex } from '~/.server/lib/meilisearch';
import { addQueue } from '~/.server/lib/stream/queue';
import { getNowUtc } from '~/.server/lib/utils';
import { SocialType } from '~/common/constants';
import { StreamTopic } from '~/common/stream-topics';
import { structureToMarkdown } from '~/lib/social-note/parse-structure';
import { extractMentionIds, objectIdToNumber } from '~/lib/utils';

import type { searchSocials } from './socials.service';

interface CreateSocialArgs {
  userId: string;
  structure: SocialStructure;
  lang: string;
}

export const createSocial = async ({ userId, structure, lang }: CreateSocialArgs) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  if (!user) {
    throw new NotFoundException('User not found');
  }
  const markdown = (structureToMarkdown(structure) || '').trim();
  if (markdown.length === 0) {
    throw new ForbiddenException('Cannot create empty social post');
  }
  const mentionIds = extractMentionIds(markdown);
  const mentionHandles = mentionIds.map((id) => id.toLowerCase());
  const hash = sha256(`${userId}:${markdown}`).toString(); // 스팸 방지
  const now = getNowUtc().toDate();
  const socialDoc = await SocialModel().create({
    authorId: userId,
    type: SocialType.POST,
    hash,
    versionHash: hash,
    lang,
    markdown,
    structure,
    publishedAt: now,
    status: SocialStatus.published,
  });
  const socialData: Prisma.SocialUncheckedCreateInput = {
    authorId: userId,
    docId: socialDoc._id.toString(),
    hash,
    versionHash: hash,
    publishedAt: now,
    status: SocialStatus.published,
  };

  const social = await prisma.$transaction(async (tx) => {
    const soc = await tx.social.create({
      data: socialData,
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
  // if (markdown.length === 0) {
  //   throw new ForbiddenException('Cannot create empty social post');
  // }
  const versionHash = sha256(`${userId}:${markdown}`).toString();

  const socialDoc = !socialId
    ? await SocialModel().create({
        authorId: userId,
        type: SocialType.POST,
        hash: '__DRAFT__', // 첫 게시 전까지는 임시 해시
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

  const social = !socialId
    ? await prisma.social.create({
        data: {
          authorId: userId,
          docId: socialDoc._id.toString(),
          hash: '__DRAFT__', // 첫 게시 전까지는 임시 해시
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
