import { useState } from 'react';

import { PostItem } from '~/components/domain/post/post-item';
import { Button } from '~/components/ui/primitives/button';
import { UiLocaleProvider } from '~/lib/i18n';
import { PostDetailTranslationViewProvider } from '~/stores/post-detail-translation-view';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';
import {
  createPostCardFixture,
  handlePostStoryNavigation,
  POST_STORY_SNAPSHOT_AT,
  type PostCardVariant,
  postCardVariantOptions,
  type PostPublicationOrigin,
  postPublicationOriginOptions,
  type PostRoundState,
  postRoundStateOptions,
  postStoryResources,
  withPostCardLongBody,
  withPostDetailReward,
} from './post-card-fixtures';

export function PostItemStory() {
  const [presentation, setPresentation] = useState<'feed' | 'article'>('feed');
  const [postType, setPostType] = useState<'NOTE' | 'ARTICLE'>('NOTE');
  const [hasQuote, setHasQuote] = useState(true);
  const [variant, setVariant] = useState<PostCardVariant>('standard');
  const [roundState, setRoundState] = useState<PostRoundState>('OPEN');
  const [publicationOrigin, setPublicationOrigin] =
    useState<PostPublicationOrigin>('USER_CREATED');
  const [quotePublicationOrigin, setQuotePublicationOrigin] =
    useState<PostPublicationOrigin>('USER_CREATED');
  const [narrow, setNarrow] = useState(false);
  const [longBody, setLongBody] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState('');
  const fixture = createPostCardFixture(
    variant,
    postType,
    roundState,
    publicationOrigin,
    quotePublicationOrigin,
  );
  const detailFixture =
    presentation === 'article' ? withPostDetailReward(fixture) : fixture;
  const source =
    !hasQuote && detailFixture.boutContext
      ? { ...detailFixture, boutContext: { ...detailFixture.boutContext, quote: null } }
      : detailFixture;
  const post = longBody ? withPostCardLongBody(source) : source;
  const item = (
    <PostItem
      key={`${variant}-${postType}-${presentation}-${longBody}`}
      post={post}
      language="ko"
      resources={postStoryResources}
      refreshFiles={async () => undefined}
      presentation={presentation}
      expanded={presentation === 'article' || expanded}
      onExpandedChange={setExpanded}
      allowPin={false}
      seoSnapshotAt={POST_STORY_SNAPSHOT_AT}
      onCommentClick={() => setMessage('댓글 버튼을 눌렀어요.')}
    />
  );

  return (
    <StorySection
      title="포스트 아이템과 상세"
      description="피드 카드와 하단 인용형 상세를 확인합니다. 상세도 카드와 같이 역할 배지·화자·본문·인용 순서로 표시하며, 본문은 전체 폭을 사용합니다. Bout·Mission의 참여글 작성 버튼과 보상 조건, 북마크 왼쪽 이어가기를 확인할 수 있습니다."
    >
      <StoryControls>
        <StorySelectControl<'feed' | 'article'>
          label="표시 화면"
          options={[
            { value: 'feed', label: '피드 카드' },
            { value: 'article', label: '포스트 상세 · 하단 인용' },
          ]}
          value={presentation}
          onValueChange={setPresentation}
        />
        <StorySelectControl<'NOTE' | 'ARTICLE'>
          label="포스트 형식"
          options={[
            { value: 'NOTE', label: '일반 포스트' },
            { value: 'ARTICLE', label: '아티클' },
          ]}
          value={postType}
          onValueChange={setPostType}
        />
        <StorySelectControl<PostCardVariant>
          label="카드 종류"
          options={postCardVariantOptions}
          value={variant}
          onValueChange={(value) => {
            setVariant(value);
            setMessage('');
            setExpanded(false);
            setLongBody(false);
          }}
        />
        {(variant === 'bout' || variant === 'mission') && (
          <>
            <StorySelectControl<PostPublicationOrigin>
              label="화자 표시"
              options={postPublicationOriginOptions}
              value={publicationOrigin}
              onValueChange={setPublicationOrigin}
            />
            <StorySelectControl<PostRoundState>
              label="모집 상태"
              options={postRoundStateOptions}
              value={roundState}
              onValueChange={setRoundState}
            />
          </>
        )}
        {(variant === 'mission' || variant === 'signal') && (
          <StorySelectControl<PostPublicationOrigin>
            label="인용 화자 표시"
            options={postPublicationOriginOptions}
            value={quotePublicationOrigin}
            onValueChange={(value) => {
              setQuotePublicationOrigin(value);
              setMessage('');
            }}
          />
        )}
        {variant !== 'standard' && (
          <Button
            size="sm"
            appearance="outline"
            aria-pressed={hasQuote}
            onClick={() => setHasQuote(!hasQuote)}
          >
            인용 {hasQuote ? '있음' : '없음'}
          </Button>
        )}
        <Button
          size="sm"
          appearance="outline"
          aria-pressed={narrow}
          onClick={() => setNarrow(!narrow)}
        >
          좁은 카드
        </Button>
        <Button
          size="sm"
          appearance="outline"
          aria-pressed={longBody}
          onClick={() => {
            setLongBody(!longBody);
            setExpanded(false);
          }}
        >
          긴 본문
        </Button>
      </StoryControls>
      <PreviewCanvas>
        <div
          className={`mx-auto w-full ${narrow ? 'max-w-75' : 'max-w-xl'}`}
          onClickCapture={(event) => handlePostStoryNavigation(event, setMessage)}
          onAuxClickCapture={(event) => handlePostStoryNavigation(event, setMessage)}
        >
          <UiLocaleProvider language="ko">
            {presentation === 'article' ? (
              <PostDetailTranslationViewProvider postId={post.id}>
                {item}
              </PostDetailTranslationViewProvider>
            ) : (
              item
            )}
          </UiLocaleProvider>
        </div>
        {message && (
          <p
            role="status"
            className="mx-auto mt-3 max-w-xl text-sm wrap-anywhere text-muted-foreground"
          >
            {message}
          </p>
        )}
      </PreviewCanvas>
    </StorySection>
  );
}
