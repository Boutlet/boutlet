import { Prisma, SocialStatus } from '@prisma/client';
import sha256 from 'crypto-js/sha256';

import type { SocialStructure } from '~/.server/db/mongoose/models/child-schemas/social-structure/social-structure';
import SocialModel, { type SearchableSocial } from '~/.server/db/mongoose/models/social';
import prisma from '~/.server/db/prisma/prisma';
import { NotFoundException } from '~/.server/lib/exceptions';
import { socialIndex } from '~/.server/lib/meilisearch';
import { addQueue } from '~/.server/lib/stream/queue';
import { getNowUtc } from '~/.server/lib/utils';
import { SocialType } from '~/common/constants';
import { StreamTopic } from '~/common/stream-topics';
import { structureToMarkdown } from '~/lib/social-note/parse-structure';
import { objectIdToNumber } from '~/lib/utils';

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
  const markdown = structureToMarkdown(structure);
  const hash = sha256(`${userId}${JSON.stringify(structure.blocks)}`).toString();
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
  const social = await prisma.social.create({
    data: socialData,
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
