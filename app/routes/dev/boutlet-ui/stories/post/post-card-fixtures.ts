import type { MouseEvent } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type {
  BoutPublicationOrigin,
  PostBoutContext,
} from '~/common/types/post-bout-context.types';
import type { SignalComposeRewardInfo } from '~/lib/posts/compose/signal-compose';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';

import { filesById, IMAGE_URL, longTextDocument, text } from './fixtures';

export type PostCardVariant = 'standard' | 'bout' | 'mission' | 'signal';
export type PostRoundState = NonNullable<PostBoutContext['round']>['status'];
export type PostPublicationOrigin = BoutPublicationOrigin;

export const POST_STORY_SNAPSHOT_AT = Date.parse('2026-10-12T01:00:00.000Z');
export const postCardVariantOptions = [
  { value: 'standard', label: '일반 포스트' },
  { value: 'bout', label: 'Bout · 함께 알아보기' },
  { value: 'mission', label: 'Mission · 참여 요청' },
  { value: 'signal', label: 'Signal · 참여글' },
] as const;
export const postRoundStateOptions = [
  { value: 'OPEN', label: '모집 중' },
  { value: 'REVIEWING', label: '검토 중' },
  { value: 'FINALIZING', label: '정산 중' },
  { value: 'CLOSED', label: '모집 종료' },
] as const;
export const postPublicationOriginOptions = [
  { value: 'USER_CREATED', label: '화자 있음 · 직접 작성' },
  { value: 'PLATFORM_PREPARED', label: '화자 없음 · 운영진 준비' },
  { value: 'COMMUNITY_PROMOTED', label: '화자 없음 · 커뮤니티 승격' },
] as const;

export const postStoryResources: HomePostsResources = {
  filesById,
  linkPreviewsById: {},
  codeHtmlsByPostId: {},
  paywallsByPostId: {},
  lockedPaywallsByPostId: {},
};

const content = {
  standard: {
    title: '온체인 서비스를 처음 쓸 때 알아두면 좋은 것들',
    body: '지갑 연결과 서명은 어떻게 다를까요? 화면에서 확인할 정보와 결과를 찾는 방법을 정리했어요. 직접 경험한 과정과 도움이 된 자료를 함께 나눠보세요.',
  },
  bout: {
    title: 'GIWA 첫 사용, 서명 요청에서 멈췄어요',
    body: '지갑 연결은 마쳤지만 서명 요청이 무엇을 승인하는지 알기 어려웠어요. 로그인 확인인지 실제 거래인지 구분할 수 있는 안내가 있으면 좋겠어요.',
  },
  mission: {
    title: '첫 사용에서 막힌 구간과 개선안을 남겨주세요',
    body: '첫 지갑 연결과 서명 과정을 직접 확인하고, 안내가 더 필요한 지점을 찾아주세요. 화면 기록에 사용 조건과 개선안을 함께 남겨주세요.',
  },
  signal: {
    title: '설정 안내보다 서명 요청의 목적이 더 궁금했어요',
    body: '첫 사용의 두 구간을 직접 기록했어요. 로그인 확인과 실제 거래 승인을 구분하는 설명이 있으면 더 안심할 수 있겠더라고요. 같은 조건에서 두 서비스의 서명 화면을 비교했습니다.',
  },
} as const;
const topicContent = {
  title: 'GIWA 서비스를 처음 쓰는 사람은 어디서 막힐까요?',
  body: '지갑 연결부터 첫 온체인 활동까지, 직접 경험한 어려움과 해결 방법을 모아 처음 쓰는 사람에게 도움이 되는 안내를 만들어요.',
};

/** Local workshop data only; stories never provide a mutation scope or exposure tracker. */
export function createPostCardFixture(
  variant: PostCardVariant,
  type: 'ARTICLE' | 'NOTE',
  roundState: PostRoundState = 'OPEN',
  publicationOrigin: PostPublicationOrigin = 'USER_CREATED',
  quotePublicationOrigin: PostPublicationOrigin = 'USER_CREATED',
): SafePost {
  const id = `bui-${type.toLowerCase()}-${variant}`;
  const representative = variant === 'bout' ? topicContent : content[variant];
  const topicOrigin =
    variant === 'bout'
      ? publicationOrigin
      : variant === 'mission'
        ? quotePublicationOrigin
        : 'USER_CREATED';
  const missionOrigin =
    variant === 'mission' ? publicationOrigin : quotePublicationOrigin;
  const topicPost = { id: 'bui-article-bout', title: topicContent.title, lang: 'KO' };
  const missionPost = {
    id: 'bui-note-mission',
    title: content.mission.title,
    lang: 'KO',
  };
  const boutContext: PostBoutContext | null =
    variant === 'standard'
      ? null
      : {
          role:
            variant === 'bout' ? 'BOUT' : variant === 'mission' ? 'MISSION' : 'SIGNAL',
          authorPresentation:
            variant === 'signal' || publicationOrigin === 'USER_CREATED'
              ? 'PROFILE'
              : 'NONE',
          ...(variant !== 'signal' && { publicationOrigin }),
          topic: {
            id: 'bui-topic',
            title: topicContent.title,
            summary: topicContent.body,
            lang: 'KO',
            publicationOrigin: topicOrigin,
            authorPresentation: topicOrigin === 'USER_CREATED' ? 'PROFILE' : 'NONE',
            post: variant === 'bout' ? { ...topicPost, id } : topicPost,
          },
          quote: {
            kind: variant === 'bout' ? 'POST' : variant === 'signal' ? 'MISSION' : 'BOUT',
            authorPresentation:
              variant === 'bout' || quotePublicationOrigin === 'USER_CREATED'
                ? 'PROFILE'
                : 'NONE',
            ...(variant !== 'bout' && { publicationOrigin: quotePublicationOrigin }),
            id:
              variant === 'bout'
                ? `bui-source-${type.toLowerCase()}`
                : variant === 'signal'
                  ? missionPost.id
                  : topicPost.id,
            title:
              variant === 'bout'
                ? content.bout.title
                : variant === 'signal'
                  ? content.mission.title
                  : topicContent.title,
            previewText:
              variant === 'bout'
                ? content.bout.body
                : variant === 'signal'
                  ? content.mission.body
                  : topicContent.body,
            lang: 'KO',
            publishedAt: '2026-10-11T23:00:00.000Z',
            author:
              variant === 'signal'
                ? { displayName: 'Boutlet', handle: 'boutlet', avatarUrl: null }
                : { displayName: 'Jin', handle: 'jin', avatarUrl: null },
            thumbnail:
              variant !== 'bout' || type === 'ARTICLE'
                ? { url: IMAGE_URL, width: 960, height: 540, blurhash: null }
                : null,
          },
          mission:
            variant === 'bout'
              ? null
              : {
                  id: 'bui-mission',
                  title: content.mission.title,
                  description: content.mission.body,
                  publicationOrigin: missionOrigin,
                  authorPresentation:
                    missionOrigin === 'USER_CREATED' ? 'PROFILE' : 'NONE',
                  post: variant === 'mission' ? { ...missionPost, id } : missionPost,
                },
          season: { id: 'bui-season', ordinal: 0, name: 'Season 0' },
          round:
            variant === 'signal'
              ? null
              : {
                  id: 'bui-round',
                  title: '첫 사용 경험 모집',
                  status: roundState,
                  submissionsCloseAt:
                    roundState === 'OPEN'
                      ? '2026-10-20T14:59:00.000Z'
                      : '2026-10-11T14:59:00.000Z',
                  budgetUnits: variant === 'bout' ? '1000000000' : '600000000',
                  maxAwardUnits: '120000000',
                  unitSymbol: 'R',
                  unitDecimals: 6,
                },
          connectedPostCount:
            variant === 'bout' ? 19 : variant === 'mission' ? 4 : undefined,
          connectedMissionCount: variant === 'bout' ? 2 : undefined,
          connectedSignalCount:
            variant === 'bout' || variant === 'mission' ? 4 : undefined,
          signalCount: variant === 'bout' ? 24 : null,
          contributionDelta:
            variant === 'signal'
              ? '서명 요청 화면 2개를 같은 조건에서 직접 비교했어요.'
              : null,
          evidenceCount: variant === 'signal' ? 2 : null,
          references:
            variant === 'signal'
              ? [
                  {
                    id: 'bui-reference',
                    title: '처음 연결하면서 확인한 서명 안내',
                    previewText:
                      '지갑 연결 뒤 서명 요청의 목적을 확인한 경험을 정리했어요. 로그인과 거래 승인을 구분해서 안내하면 좋겠어요.',
                    lang: 'KO',
                    author: { displayName: 'Haru', handle: 'haru' },
                  },
                ]
              : [],
        };

  return {
    id,
    type,
    authorId: 'bui-author',
    lang: 'KO',
    status: 'PUBLISHED',
    visibility: 'PUBLIC',
    accessMode: 'FREE',
    title: type === 'ARTICLE' ? representative.title : null,
    previewText: representative.body,
    originalPostId: boutContext?.quote?.id ?? null,
    i18n: null,
    deletedAt: null,
    author: {
      displayName:
        variant === 'signal' ? 'Minji' : variant === 'bout' ? 'Jin' : 'Boutlet',
      handle: variant === 'signal' ? 'minji' : variant === 'bout' ? 'jin' : 'boutlet',
      currentAvatar: null,
    },
    channel: null,
    thumbnailFileId: type === 'ARTICLE' ? 'bui-cover' : null,
    thumbnailFile:
      type === 'ARTICLE'
        ? {
            renderCache: {
              version: 1,
              preview: { url: IMAGE_URL },
              original: { url: IMAGE_URL, width: 960, height: 540 },
            },
          }
        : null,
    document: {
      structure: {
        version: 1,
        blocks: [
          ...(type === 'ARTICLE'
            ? [
                {
                  id: 'bui-title',
                  type: 'heading',
                  level: 1,
                  content: text(representative.title),
                },
              ]
            : variant !== 'standard'
              ? [
                  {
                    id: 'bui-title',
                    type: 'paragraph',
                    content: [
                      { type: 'text', text: representative.title, marks: { bold: true } },
                    ],
                  },
                ]
              : []),
          { id: 'bui-body', type: 'paragraph', content: text(representative.body) },
        ],
      },
    },
    createdAt: '2026-10-11T23:00:00.000Z',
    updatedAt: '2026-10-11T23:00:00.000Z',
    publishedAt: '2026-10-11T23:00:00.000Z',
    viewCount: 126,
    commentCount: 4,
    bookmarkCount: 0,
    reactionCount: 8,
    reactions: [],
    reactionSummary: { byKind: { LIKE: 5, INSIGHTFUL: 3 }, total: 8, myKinds: [] },
    paywalls: [],
    curationPool: null,
    boutContext,
  } as unknown as SafePost;
}

/** Extend the actual representative document; the quoted source remains independent. */
export function withPostCardLongBody(post: SafePost): SafePost {
  const summary = Array.from(
    { length: 16 },
    () =>
      '관찰한 내용을 같은 조건에서 비교하고, 확인한 과정과 결과를 기록하며 함께 알아가요. 펼치면 긴 내용도 모두 읽을 수 있습니다.',
  ).join(' ');
  const document = post.document.structure as unknown as PostDocumentV1;
  return {
    ...post,
    previewText: summary,
    document: {
      ...post.document,
      structure: {
        version: 1,
        blocks: [
          ...document.blocks.filter((block) => block.id === 'bui-title'),
          { id: 'bui-long-body', type: 'paragraph', content: text(summary) },
          ...longTextDocument.blocks.slice(1),
        ],
      } as unknown as typeof post.document.structure,
    },
  };
}

/** Keep fixture links/card navigation inside the workshop while buttons retain local behavior. */
export function handlePostStoryNavigation(
  event: MouseEvent<HTMLDivElement>,
  onNavigate: (message: string) => void,
) {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest('a[href]');
  if (link) {
    event.preventDefault();
    onNavigate(`예시 링크: ${link.getAttribute('href')}`);
    return;
  }
  const card = event.target.closest('[data-post-id]');
  if (
    card &&
    !event.target.closest(
      'button, input, textarea, select, [role="button"], [role="menuitem"], [data-no-post-open]',
    )
  ) {
    event.preventDefault();
    onNavigate(`예시 링크: /posts/${card.getAttribute('data-post-id')}`);
  }
}

/** Detail workshop data; no draft/private policy or mutation endpoint is used. */
export function withPostDetailReward(post: SafePost): SafePost {
  const context = post.boutContext;
  if (
    !context ||
    (context.role !== 'BOUT' && context.role !== 'MISSION') ||
    (context.role === 'MISSION' && !context.mission) ||
    !context.round
  )
    return post;
  const round = context.round;
  const rewardInfo: SignalComposeRewardInfo = {
    id: round.id,
    title: round.title,
    description: '직접 경험한 과정을 참여글 본문에 자유롭게 남겨주세요.',
    seasonTitle: context.season?.name ?? 'Season 0',
    season: {
      description: '사용 경험과 발견한 내용을 함께 알아보는 시즌입니다.',
      status: 'ACTIVE',
      startsAt: '2026-10-01T00:00:00.000Z',
      submissionsEndAt: '2026-10-25T00:00:00.000Z',
      reviewsEndAt: '2026-10-31T00:00:00.000Z',
    },
    target:
      context.role === 'MISSION'
        ? { kind: 'MISSION', id: context.mission!.id, title: context.mission!.title }
        : { kind: 'BOUT', id: context.topic.id, title: context.topic.title },
    budget: {
      budgetUnits: round.budgetUnits,
      maxAwardUnits: round.maxAwardUnits!,
      unitSymbol: round.unitSymbol,
      unitDecimals: round.unitDecimals,
      displayBudget: context.role === 'MISSION' ? '600 R' : '1,000 R',
      displayMaxAward: '120 R',
      displaySeasonParticipantCap: '300 R',
    },
    opensAt: '2026-10-01T00:00:00.000Z',
    submissionsCloseAt: round.submissionsCloseAt,
    reviewsCloseAt: '2026-10-25T00:00:00.000Z',
    awardEnvironment: 'MAINNET',
    policy: {
      rubric: [],
      eligibility: [],
      deliverables: [],
      termsText: '참여글을 검토한 뒤 보상을 확정합니다.',
      minimumScoreBps: 6000,
      requireEvidence: false,
      minimumEvidenceCount: 0,
      appealWindowSeconds: 259200,
      acceptedEvidenceKinds: [],
      responsibleActorKind: null,
      allowedAuthorKinds: [],
      excludedAffiliations: [],
    },
  };
  return { ...post, boutContext: { ...context, rewardInfo } };
}
