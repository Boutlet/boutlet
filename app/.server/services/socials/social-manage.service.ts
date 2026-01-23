import { NotificationType, SocialStatus } from '@prisma/client';
import sha256 from 'crypto-js/sha256';

import SocialModel, { type SearchableSocial } from '~/.server/db/mongoose/models/social';
import SocialPaywallContentModel from '~/.server/db/mongoose/models/social-paywall-content';
import prisma from '~/.server/db/prisma/prisma';
import { ForbiddenException, NotFoundException } from '~/.server/lib/exceptions';
import { socialIndex } from '~/.server/lib/meilisearch';
import { addQueue } from '~/.server/lib/stream/queue';
import { env, getNowUtc } from '~/.server/lib/utils';
import { SocialStatus as SocialStatusEnum } from '~/common/constants';
import { StreamTopic } from '~/common/stream-topics';
import { structureToMarkdown } from '~/lib/social-note/parse-structure';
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

  const markdown = (
    structureToMarkdown(socialDoc.structure, {
      socialId: socialDoc._id.toString(),
      baseUrl:
        env('NODE_ENV') === 'production'
          ? 'https://www.boutlet.io'
          : 'http://localhost:3001',
    }) || ''
  ).trim();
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

  // paywall contents 불러오기
  const paywallContents = await SocialPaywallContentModel().find({
    socialDocId: socialDoc._id,
  });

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
    // paywallContents 있는 경우
    if (paywallContents.length > 0) {
      await Promise.all(
        paywallContents.map((pc) =>
          tx.socialPaywallAccess.create({
            data: {
              userId,
              socialId: soc.id,
              socialDocId: pc.socialDocId.toString(),
              paywallContentDocId: pc._id.toString(),
              paywallKey: pc.key,
              metadata: { isOwner: true },
            },
          }),
        ),
      );
    }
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
