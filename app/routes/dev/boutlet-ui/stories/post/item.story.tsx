import { useState } from 'react';

import { PostItem } from '~/components/domain/post/post-item';
import { Button } from '~/components/ui/primitives/button';
import { UiLocaleProvider } from '~/lib/i18n';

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
} from './post-card-fixtures';

export function PostItemStory() {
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
    'NOTE',
    roundState,
    publicationOrigin,
    quotePublicationOrigin,
  );
  const post = longBody ? withPostCardLongBody(fixture) : fixture;

  return (
    <StorySection
      title="포스트 아이템 카드"
      description="작성자·본문·액션을 포함한 실제 NOTE 카드입니다. Bout과 Mission의 화자 표시, 인용 대상의 독립적인 화자 표시와 긴 본문 접기·펼치기를 확인할 수 있습니다. 대표 포스트 본문과 인용 원문은 별도 콘텐츠이며, Signal은 화자를 항상 표시합니다."
    >
      <StoryControls>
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
            <PostItem
              key={`${variant}-${longBody}`}
              post={post}
              language="ko"
              resources={postStoryResources}
              refreshFiles={async () => undefined}
              expanded={expanded}
              onExpandedChange={setExpanded}
              allowPin={false}
              seoSnapshotAt={POST_STORY_SNAPSHOT_AT}
              onCommentClick={() => setMessage('댓글 버튼을 눌렀어요.')}
            />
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
