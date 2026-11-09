import { type ComponentType, useState } from 'react';

import PostItemActions from '~/components/domain/post/post-item/components/post-item-actions';
import { PostItemHeader } from '~/components/domain/post/post-item/components/post-item-header';
import { PostQuotePreview } from '~/components/domain/post/post-item/components/post-quote-preview';
import {
  BoutIcon,
  CurationIcon,
  type IconProps,
  MissionIcon,
  SignalIcon,
} from '~/components/icons';
import { ThreadIcon } from '~/components/icons/thread-icon';
import { UiLocaleProvider } from '~/lib/i18n';
import { getPostBoutBountyAmount } from '~/lib/posts/post-bout-presentation';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';
import { missionIconProposals } from './mission-icon-proposals';
import {
  createPostCardFixture,
  handlePostStoryNavigation,
  type PostCardVariant,
  postCardVariantOptions,
} from './post-card-fixtures';

const sizes = [14, 20, 24, 32] as const;
const connectedPostCountOptions = [
  { value: '0', label: '0개' },
  { value: '4', label: '4개' },
  { value: '19', label: '19개' },
  { value: '1200', label: '1,200개' },
] as const;
const roles = [
  { id: 'BOUT', name: 'Bout', label: '함께 알아보기', variant: 'bout' },
  { id: 'MISSION', name: 'Mission', label: '참여 요청', variant: 'mission' },
  { id: 'SIGNAL', name: 'Signal', label: '참여글', variant: 'signal' },
] as const;
type MissionProposal = {
  id: string;
  label: string;
  description: string;
  Icon: ComponentType<IconProps>;
};
const proposals: readonly MissionProposal[] = missionIconProposals;
const proposalOptions = proposals.map(({ id, label }) => ({ value: id, label }));
const badgeClassName =
  'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium';
const brandBadgeClassName = `${badgeClassName} bg-brand-soft text-brand-text`;
const brandOutlineBadgeClassName = `${badgeClassName} bg-transparent text-brand-text ring-1 ring-inset ring-brand-border`;
const secondaryBadgeClassName = `${badgeClassName} bg-neutral-soft text-neutral-text`;

function RoleBadge({
  role,
  missionIcon,
}: {
  role: (typeof roles)[number];
  missionIcon: ComponentType<IconProps>;
}) {
  const RoleIcon =
    role.id === 'BOUT' ? BoutIcon : role.id === 'SIGNAL' ? SignalIcon : missionIcon;
  return (
    <span
      className={
        role.id === 'BOUT'
          ? brandBadgeClassName
          : role.id === 'MISSION'
            ? brandOutlineBadgeClassName
            : secondaryBadgeClassName
      }
    >
      <RoleIcon size={14} aria-hidden="true" />
      {role.label}
    </span>
  );
}

export function PostIconsStory() {
  const [selected, setSelected] = useState(proposals[0].id);
  const [message, setMessage] = useState('');
  const [threadVariant, setThreadVariant] = useState<PostCardVariant>('bout');
  const [threadCount, setThreadCount] = useState('19');
  const threadPost = createPostCardFixture(threadVariant, 'NOTE');
  const threadTitle = createPostCardFixture(threadVariant, 'ARTICLE').title;
  const connectedPostCount = Number(threadCount);
  const connectedMissionCount =
    threadVariant === 'bout' ? Math.min(2, connectedPostCount) : 0;
  const threadPreviewPost = {
    ...threadPost,
    boutContext: threadPost.boutContext
      ? {
          ...threadPost.boutContext,
          connectedPostCount,
          connectedMissionCount,
          connectedSignalCount: Math.min(4, connectedPostCount - connectedMissionCount),
        }
      : null,
  };
  const selectedProposal =
    proposals.find((proposal) => proposal.id === selected) ?? proposals[0];
  const SelectedMissionIcon = selectedProposal.Icon;

  return (
    <>
      <StorySection
        title="큐레이트 · 열린 더블업"
        description="추천 큐레이트는 열린 두 개의 위쪽 화살표, 수익 공유 큐레이트는 같은 형태에 코인 표시를 더합니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid max-w-2xl gap-6 sm:grid-cols-2">
            {(['support', 'revenue'] as const).map((variant) => {
              const label =
                variant === 'support' ? '추천 큐레이트' : '수익 공유 큐레이트';
              return (
                <div key={variant} className="min-w-0">
                  <h3 className="mb-3 text-sm font-semibold">{label}</h3>
                  <div className="grid grid-cols-4 gap-3">
                    {sizes.map((size) => (
                      <div key={size} className="text-center">
                        <div className="flex h-12 items-center justify-center text-muted-foreground">
                          <CurationIcon
                            variant={variant}
                            size={size}
                            aria-label={`${label} ${size}px`}
                          />
                        </div>
                        <span className="block text-xs text-muted-foreground">
                          {size}px
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-3 text-brand-text">
                    <CurationIcon variant={variant} />
                    <span className="inline-flex rounded-lg bg-brand-soft p-2">
                      <CurationIcon variant={variant} />
                    </span>
                    <span className="text-xs">기본 · 활성 배경</span>
                  </div>
                </div>
              );
            })}
          </div>
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="연결 카드 · 이어가기"
        description="Bout과 Mission에서 북마크 왼쪽에 이어가기 버튼을 표시합니다. 메뉴에는 참여글 작성과 연결된 포스트 수만 표시합니다. Signal과 일반 포스트에는 표시하지 않습니다."
      >
        <StoryControls className="max-w-lg grid-cols-2 d:grid-cols-2 x:grid-cols-2">
          <StorySelectControl<PostCardVariant>
            label="포스트 역할"
            options={postCardVariantOptions}
            value={threadVariant}
            onValueChange={(value) => {
              setThreadVariant(value);
              setThreadCount(value === 'bout' ? '19' : value === 'mission' ? '4' : '0');
              setMessage('');
            }}
          />
          <StorySelectControl<string>
            label="연결된 포스트 수"
            options={connectedPostCountOptions}
            value={threadCount}
            onValueChange={setThreadCount}
          />
        </StoryControls>
        <PreviewCanvas>
          <div
            onClickCapture={(event) => handlePostStoryNavigation(event, setMessage)}
            onAuxClickCapture={(event) => handlePostStoryNavigation(event, setMessage)}
          >
            <div className="mx-auto mb-5 grid max-w-sm grid-cols-4 gap-3">
              {sizes.map((size) => (
                <div key={size} className="text-center">
                  <div className="flex h-12 items-center justify-center text-muted-foreground">
                    <ThreadIcon size={size} aria-label={`연결 카드 ${size}px`} />
                  </div>
                  <span className="block text-xs text-muted-foreground">{size}px</span>
                </div>
              ))}
            </div>
            <UiLocaleProvider language="ko">
              <article className="mx-auto max-w-lg min-w-0 space-y-4 rounded-2xl border border-border bg-surface-raised p-4">
                <p className="text-xs text-muted-foreground">
                  {
                    postCardVariantOptions.find(
                      (option) => option.value === threadVariant,
                    )?.label
                  }
                </p>
                <h3 className="text-base leading-relaxed font-semibold wrap-anywhere">
                  {threadTitle}
                </h3>
                <p className="line-clamp-3 text-sm leading-relaxed wrap-anywhere text-foreground/75">
                  {threadPreviewPost.boutContext?.role === 'BOUT'
                    ? threadPreviewPost.boutContext.topic.summary
                    : threadPreviewPost.previewText}
                </p>
                <PostItemActions post={threadPreviewPost} language="ko" />
              </article>
            </UiLocaleProvider>
          </div>
          {message && (
            <p role="status" className="mt-3 text-xs wrap-anywhere text-muted-foreground">
              {message}
            </p>
          )}
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="Mission 아이콘 3안"
        description="현재 적용된 1안과 두 가지 대안을 크기별로 비교합니다."
      >
        <PreviewCanvas>
          <div className="grid gap-4 d:grid-cols-3">
            {proposals.map((proposal) => {
              const ProposalIcon = proposal.Icon;
              return (
                <div
                  key={proposal.id}
                  className="min-w-0 rounded-xl border border-border bg-surface-raised p-4"
                >
                  <h3 className="text-sm font-semibold text-foreground">
                    {proposal.label}
                  </h3>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    {proposal.description}
                  </p>
                  <div className="mt-4 grid grid-cols-4 gap-2">
                    {sizes.map((size) => (
                      <div key={size} className="min-w-0 text-center">
                        <div className="flex h-12 items-center justify-center text-brand-text">
                          <ProposalIcon
                            size={size}
                            aria-label={`${proposal.label} Mission ${size}px`}
                          />
                        </div>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {size}px
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 border-t border-border pt-3">
                    <p className="mb-2 text-xs text-muted-foreground">실제 14px 배지</p>
                    <span className={brandOutlineBadgeClassName}>
                      <ProposalIcon size={14} aria-hidden="true" />
                      참여 요청
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="현재 제품 Mission"
        description="1번 둥근 사각형 물음표를 실제 제품에 적용했습니다."
      >
        <PreviewCanvas className="min-h-28">
          <div className="flex flex-wrap items-center justify-center gap-5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <MissionIcon size={24} aria-label="현재 Mission 24px" />
              <span>현재 아이콘</span>
            </div>
            <span className={brandOutlineBadgeClassName}>
              <MissionIcon size={14} aria-hidden="true" />
              참여 요청
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="카드에서 보기"
        description="Bout과 Signal은 현재 아이콘을 유지합니다. 작성자 위 역할 배지에서 선택한 Mission 아이콘을 비교합니다."
      >
        <StoryControls className="max-w-sm grid-cols-1 d:grid-cols-1 x:grid-cols-1">
          <StorySelectControl<string>
            label="카드에 적용할 Mission"
            options={proposalOptions}
            value={selected}
            onValueChange={(value) => {
              setSelected(value);
              setMessage('');
            }}
          />
        </StoryControls>
        <PreviewCanvas>
          <div
            className="grid gap-4 d:grid-cols-3"
            aria-label={`${selectedProposal.label} 카드 미리보기`}
            onClickCapture={(event) => handlePostStoryNavigation(event, setMessage)}
            onAuxClickCapture={(event) => handlePostStoryNavigation(event, setMessage)}
          >
            <UiLocaleProvider language="ko">
              {roles.map((role) => {
                const post = createPostCardFixture(role.variant, 'NOTE');
                const context = post.boutContext;
                const quote = context?.quote;
                const bountyAmount = getPostBoutBountyAmount(context);
                return (
                  <article
                    key={role.id}
                    className="min-w-0 space-y-3 rounded-2xl border border-border bg-surface-raised p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <RoleBadge role={role} missionIcon={SelectedMissionIcon} />
                      {bountyAmount && (
                        <span
                          data-slot="post-bout-bounty-amount"
                          className="min-w-0 text-xs font-medium wrap-anywhere text-foreground/75"
                          aria-label={`바운티 총 예산: ${bountyAmount}`}
                          title={`바운티 총 예산: ${bountyAmount}`}
                        >
                          {bountyAmount}
                        </span>
                      )}
                    </div>
                    <PostItemHeader post={{ ...post, publishedAt: null }} language="ko" />
                    {role.id === 'BOUT' && context && (
                      <h3 className="text-base leading-relaxed font-semibold wrap-anywhere">
                        {context.topic.title}
                      </h3>
                    )}
                    <p className="line-clamp-3 text-sm leading-relaxed wrap-anywhere text-foreground/75">
                      {role.id === 'BOUT' ? context?.topic.summary : post.previewText}
                    </p>
                    {quote && (
                      <PostQuotePreview quote={{ ...quote, id: null, thumbnail: null }} />
                    )}
                  </article>
                );
              })}
            </UiLocaleProvider>
          </div>
          {message && (
            <p role="status" className="mt-3 text-xs wrap-anywhere text-muted-foreground">
              {message}
            </p>
          )}
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
