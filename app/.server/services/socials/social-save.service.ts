import { type Social, SocialStatus } from '@prisma/client';
import sha256 from 'crypto-js/sha256';

import type { SocialStructure } from '~/.server/db/mongoose/models/child-schemas/social-structure/social-structure';
import SocialModel from '~/.server/db/mongoose/models/social';
import SocialPaywallContentModel from '~/.server/db/mongoose/models/social-paywall-content';
import prisma from '~/.server/db/prisma/prisma';
import { ForbiddenException, NotFoundException } from '~/.server/lib/exceptions';
import { SocialLang, SocialType } from '~/common/constants';
import { structureToMarkdown } from '~/lib/social-note/parse-structure';
import type { PaywallExtracted } from '~/lib/social-note/types/social-block';

import type { searchSocials } from './socials.service';
import { matchSocialImageBlocks } from './utils/image-utils';

// BigInt JSON 직렬화 처리
(BigInt.prototype as any).toJSON = function () {
  return this.toString();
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
      // 유료 블럭 이미지 처리
      item.structure.blocks = await matchSocialImageBlocks({
        blocks: item.structure.blocks,
        userId,
        socialId,
        isProtected: true,
      });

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

  // 일반 블럭 이미지 처리
  socialDoc.structure.blocks = await matchSocialImageBlocks({
    blocks: socialDoc.structure.blocks,
    userId,
    socialId,
    isProtected: false,
  });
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
