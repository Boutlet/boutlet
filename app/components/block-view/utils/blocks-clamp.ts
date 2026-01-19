import type {
  PaywallBlock,
  PaywallContentsByKey,
  SocialBlock,
} from '~/lib/social-note/types/social-block';

export function flattenBlocksForFeedClamp(args: {
  blocks: SocialBlock[];
  paywallContentsByKey?: PaywallContentsByKey;
  hasPaywallAccess?: (key: string) => boolean;
  depth?: number;
}): SocialBlock[] {
  const { blocks, paywallContentsByKey, hasPaywallAccess } = args;
  const depth = args.depth ?? 0;

  // 혹시 모를 순환/무한 확장 방지
  if (depth > 3) return blocks;

  const out: SocialBlock[] = [];

  for (const b of blocks) {
    if (b?.type !== 'paywall') {
      out.push(b);
      continue;
    }

    const pb = b as unknown as PaywallBlock & SocialBlock;
    const allowed = hasPaywallAccess ? hasPaywallAccess(pb.key) : false;

    if (!allowed) {
      // locked: UI에 paywall 카드가 "그 블록 자체"로 나타나므로 그대로 둔다
      out.push(b);
      continue;
    }

    const content = paywallContentsByKey?.[pb.key];
    const inner = content?.structure?.blocks;

    if (!inner?.length) {
      // allowed지만 structure를 아직 못 가져왔거나 삭제됨: BlockView가 PaywallLoadFailed를 렌더하니
      // "paywall 카드 1개"처럼 취급되도록 원 블록을 유지하는 편이 UX가 안정적
      out.push(b);
      continue;
    }

    // unlocked: paywall 래퍼는 UI 의미가 사라지므로 inner blocks로 "치환"
    out.push(
      ...flattenBlocksForFeedClamp({
        blocks: inner as SocialBlock[],
        paywallContentsByKey,
        hasPaywallAccess,
        depth: depth + 1,
      }),
    );
  }

  return out;
}

export function findSecondMediaIndex(blocks: SocialBlock[]) {
  let seen = 0;
  for (let i = 0; i < blocks.length; i++) {
    const t = blocks[i]?.type;
    if (t === 'image' || t === 'paywall') {
      seen += 1;
      if (seen === 2) return i;
    }
  }
  return -1;
}
