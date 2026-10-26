import { useState } from 'react';

import { PostArticleItem, PostItem } from '~/components/domain/post/post-item';
import { Button } from '~/components/ui/primitives/button';
import { UiLocaleProvider } from '~/lib/i18n';
import { getPostFeedPresentation } from '~/lib/posts/post-bout-presentation';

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

export function PostArticleStory() {
  const [variant, setVariant] = useState<PostCardVariant>('standard');
  const [roundState, setRoundState] = useState<PostRoundState>('OPEN');
  const [publicationOrigin, setPublicationOrigin] =
    useState<PostPublicationOrigin>('USER_CREATED');
  const [quotePublicationOrigin, setQuotePublicationOrigin] =
    useState<PostPublicationOrigin>('USER_CREATED');
  const [thumbnail, setThumbnail] = useState(true);
  const [hasTitle, setHasTitle] = useState(true);
  const [narrow, setNarrow] = useState(false);
  const [longBody, setLongBody] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState('');
  const fixture = createPostCardFixture(
    variant,
    'ARTICLE',
    roundState,
    publicationOrigin,
    quotePublicationOrigin,
  );
  const presentation = getPostFeedPresentation(fixture);
  const post =
    presentation === 'note' && longBody ? withPostCardLongBody(fixture) : fixture;
  const articlePost = hasTitle ? post : { ...post, title: null };

  return (
    <StorySection
      title="아티클 피드 카드"
      description="ARTICLE 타입도 Bout과 Mission은 펼칠 수 있는 일반 포스트 카드로 표시합니다. 일반 아티클과 Signal은 아티클 카드로 표시하며, 썸네일이 없으면 본문을 넓게, 제목도 없으면 첫 문장을 강조합니다. 대표 포스트 본문과 인용 원문은 별도 콘텐츠이며, 카드와 인용 대상의 화자 표시를 각각 선택할 수 있습니다."
    >
      <StoryControls>
        <StorySelectControl<PostCardVariant>
          label="포스트 역할"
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
              onValueChange={(value) => {
                setPublicationOrigin(value);
                setMessage('');
              }}
            />
            <StorySelectControl<PostRoundState>
              label="연결된 모집 상태"
              options={postRoundStateOptions}
              value={roundState}
              onValueChange={(value) => {
                setRoundState(value);
                setMessage('');
              }}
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
        {presentation === 'article' ? (
          <>
            <Button
              size="sm"
              appearance="outline"
              aria-pressed={!thumbnail}
              onClick={() => setThumbnail((value) => !value)}
            >
              썸네일 없이 보기
            </Button>
            <Button
              size="sm"
              appearance="outline"
              aria-pressed={!hasTitle}
              onClick={() => setHasTitle((value) => !value)}
            >
              제목 없이 보기
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            appearance="outline"
            aria-pressed={longBody}
            onClick={() => {
              setLongBody((value) => !value);
              setExpanded(false);
            }}
          >
            긴 본문
          </Button>
        )}
        <Button
          size="sm"
          appearance="outline"
          aria-pressed={narrow}
          onClick={() => setNarrow((value) => !value)}
        >
          좁은 카드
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
              <PostArticleItem
                post={
                  thumbnail
                    ? articlePost
                    : {
                        ...articlePost,
                        thumbnailFileId: null,
                        thumbnailFile: null,
                        boutContext: post.boutContext
                          ? {
                              ...post.boutContext,
                              quote: post.boutContext.quote
                                ? { ...post.boutContext.quote, thumbnail: null }
                                : post.boutContext.quote,
                            }
                          : null,
                      }
                }
                language="ko"
                resources={postStoryResources}
                seoSnapshotAt={POST_STORY_SNAPSHOT_AT}
                allowPin={false}
                onCommentClick={() => setMessage('댓글 버튼을 눌렀어요.')}
              />
            ) : (
              <PostItem
                key={`${variant}-${longBody}`}
                post={post}
                language="ko"
                resources={postStoryResources}
                refreshFiles={async () => undefined}
                expanded={expanded}
                onExpandedChange={setExpanded}
                seoSnapshotAt={POST_STORY_SNAPSHOT_AT}
                allowPin={false}
                onCommentClick={() => setMessage('댓글 버튼을 눌렀어요.')}
              />
            )}
          </UiLocaleProvider>
          {message && (
            <p role="status" className="mt-3 text-sm wrap-anywhere text-muted-foreground">
              {message}
            </p>
          )}
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
