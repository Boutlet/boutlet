import { PaywallAccessStatus } from '@prisma/client';
import { Types } from 'mongoose';

import SocialPaywallContentModel, {
  type SocialPaywallContent,
} from '~/.server/db/mongoose/models/social-paywall-content';
import prisma from '~/.server/db/prisma/prisma';
import type { Lean } from '~/common/types';
import type { PaywallContentPreview } from '~/lib/social-note/types/social-block';

type MergedSocialLike = { _id: any; structure?: { blocks?: any[] } };

type BuildPaywallResult = {
  paywallContents: Lean<SocialPaywallContent[]>;
  paywallContentPreviews: PaywallContentPreview[];
};

type PaywallPair = { socialDocId: string; key: string };

const collectPaywallPairs = (merged: MergedSocialLike[]): PaywallPair[] => {
  const pairs: PaywallPair[] = [];
  for (const m of merged) {
    const blocks = m?.structure?.blocks ?? [];
    for (const b of blocks) {
      if (b?.type === 'paywall' && typeof b?.key === 'string' && b.key.length > 0) {
        pairs.push({ socialDocId: m._id.toString(), key: b.key });
      }
    }
  }
  return pairs;
};

const countInlineLines = (nodes?: any[]): number => {
  if (!nodes || nodes.length === 0) return 0;

  let breaks = 0;
  const walk = (arr: any[]) => {
    for (const n of arr) {
      if (!n) continue;
      if (n.type === 'br') breaks += 1;

      // 안전하게: 텍스트 내용 자체는 쓰지 않고 '\n' 개수만 센다
      if (typeof n.text === 'string') {
        for (let i = 0; i < n.text.length; i++) if (n.text[i] === '\n') breaks += 1;
      }

      if (Array.isArray(n.children)) walk(n.children);
    }
  };
  walk(nodes);

  return Math.max(1, breaks + 1);
};

const blockLineCount = (block: any): number => {
  if (!block) return 0;

  switch (block.type) {
    case 'paragraph':
    case 'heading':
    case 'quote':
      return countInlineLines(block.children);

    case 'list': {
      const items = Array.isArray(block.items) ? block.items : [];
      let max = 0;
      for (const it of items) max = Math.max(max, countInlineLines(it?.children));
      return max;
    }

    case 'code': {
      const code = typeof block.code === 'string' ? block.code : '';
      if (!code) return 0;
      let breaks = 0;
      for (let i = 0; i < code.length; i++) if (code[i] === '\n') breaks += 1;
      return Math.max(1, breaks + 1);
    }

    case 'html': {
      const html = typeof block.html === 'string' ? block.html : '';
      if (!html) return 0;
      // <br> + '\n' 정도만 카운트 (정교 파싱 X)
      let br = 0;
      const lower = html.toLowerCase();
      let idx = 0;
      while (true) {
        const next = lower.indexOf('<br', idx);
        if (next === -1) break;
        br += 1;
        idx = next + 3;
      }
      let nl = 0;
      for (let i = 0; i < html.length; i++) if (html[i] === '\n') nl += 1;
      return Math.max(1, br + nl + 1);
    }

    default:
      return 0;
  }
};

const makePreviewFromPaywallContent = (
  doc: Lean<SocialPaywallContent>,
): PaywallContentPreview => {
  const blocks = doc?.structure?.blocks ?? [];

  // 정책: 이미지가 하나라도 있으면 image
  for (const b of blocks) {
    if (b?.type === 'image' && b?.image) {
      return {
        socialDocId: doc.socialDocId,
        key: doc.key,
        type: 'image',
        blurhash: b.image.blurhash,
        dominantColorHex: b.image.dominantColorHex,
        width: b.image.width,
        height: b.image.height,
      };
    }
  }

  // 이미지 없으면 text
  const blockCount = blocks.length;
  let isLg = blockCount >= 4;

  if (!isLg) {
    for (const b of blocks) {
      if (blockLineCount(b) >= 4) {
        isLg = true;
        break;
      }
    }
  }

  return {
    socialDocId: doc.socialDocId,
    key: doc.key,
    type: 'text',
    textSize: isLg ? 'lg' : 'sm',
  };
};

/**
 * merged 소셜 목록을 바탕으로,
 * - 권한 있는 paywallContents (mongo docs)
 * - 권한 없는 paywallContentPreviews (내용 없는 preview)
 * 를 함께 만들어 반환한다.
 */
export const buildPaywallContentsAndPreviews = async (args: {
  merged: MergedSocialLike[];
  userId: string;
}): Promise<BuildPaywallResult> => {
  const { merged, userId } = args;

  const paywallPairs = collectPaywallPairs(merged);
  if (paywallPairs.length === 0) {
    return { paywallContents: [], paywallContentPreviews: [] };
  }

  // Access lookup
  const paywallAccessList = await prisma.socialPaywallAccess.findMany({
    where: {
      userId,
      socialDocId: { in: [...new Set(paywallPairs.map((p) => p.socialDocId))] },
      status: PaywallAccessStatus.active,
      grantedAt: { lte: new Date() },
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    select: {
      socialDocId: true,
      paywallKey: true,
      paywallContentDocId: true,
    },
  });

  const accessKeySet = new Set(
    paywallAccessList.map((a) => `${a.socialDocId}:${a.paywallKey}`),
  );

  // granted contents: paywallContentDocId로 정확 조회
  const grantedIds = paywallAccessList
    .map((a) => a.paywallContentDocId)
    .filter(Boolean)
    .map((id) => new Types.ObjectId(id));

  const paywallContents =
    grantedIds.length > 0
      ? await SocialPaywallContentModel()
          .find({ _id: { $in: grantedIds } })
          .lean<Lean<SocialPaywallContent[]>>()
      : ([] as any);

  // denied pairs
  const deniedPairs = paywallPairs.filter(
    (p) => !accessKeySet.has(`${p.socialDocId}:${p.key}`),
  );

  if (deniedPairs.length === 0) {
    return { paywallContents, paywallContentPreviews: [] };
  }

  // denied previews: 필요한 socialDocId들만 로드 후 key로 매칭
  const deniedSocialDocIds = [...new Set(deniedPairs.map((p) => p.socialDocId))].map(
    (id) => new Types.ObjectId(id),
  );

  const deniedDocs = await SocialPaywallContentModel()
    .find({ socialDocId: { $in: deniedSocialDocIds } })
    // preview 생성에 필요한 최소 필드만
    .select(
      [
        'socialDocId',
        'key',
        // structure 내에서는 "라인 수 판단용" + "이미지 메타"만
        'structure.blocks.type',
        'structure.blocks.children',
        'structure.blocks.items',
        'structure.blocks.code',
        'structure.blocks.html',
        'structure.blocks.image.blurhash',
        'structure.blocks.image.width',
        'structure.blocks.image.height',
        'structure.blocks.image.dominantColorHex',
      ].join(' '),
    )
    .lean<Lean<SocialPaywallContent[]>>();

  const map = new Map<string, Lean<SocialPaywallContent>>();
  for (const d of deniedDocs) {
    map.set(`${d.socialDocId.toString()}:${d.key}`, d);
  }

  const paywallContentPreviews = deniedPairs
    .map((p) => map.get(`${p.socialDocId}:${p.key}`))
    .filter(Boolean)
    .map((doc) => makePreviewFromPaywallContent(doc!));

  return { paywallContents, paywallContentPreviews };
};
