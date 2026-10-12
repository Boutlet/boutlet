import { useState } from 'react';

import { PostArticleItem } from '~/components/domain/post/post-item';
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
  type PostRoundState,
  postRoundStateOptions,
  postStoryResources,
} from './post-card-fixtures';

export function PostArticleStory() {
  const [variant, setVariant] = useState<PostCardVariant>('standard');
  const [roundState, setRoundState] = useState<PostRoundState>('OPEN');
  const [thumbnail, setThumbnail] = useState(true);
  const [narrow, setNarrow] = useState(false);
  const [message, setMessage] = useState('');
  const post = createPostCardFixture(variant, 'ARTICLE', roundState);

  return (
    <StorySection
      title="아티클 피드 카드"
      description="일반 아티클과 V2 요약 인용 카드를 비교합니다. Bout은 원문을, Mission은 Bout을 인용합니다. Signal은 참여한 Mission을 인용하고 Mission이 없으면 Bout을 인용합니다. 예시 링크는 이동할 경로를 표시합니다."
    >
      <StoryControls>
        <StorySelectControl<PostCardVariant>
          label="포스트 역할"
          options={postCardVariantOptions}
          value={variant}
          onValueChange={(value) => {
            setVariant(value);
            setMessage('');
          }}
        />
        {(variant === 'bout' || variant === 'mission') && (
          <StorySelectControl<PostRoundState>
            label="연결된 모집 상태"
            options={postRoundStateOptions}
            value={roundState}
            onValueChange={(value) => {
              setRoundState(value);
              setMessage('');
            }}
          />
        )}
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
            <PostArticleItem
              post={
                thumbnail
                  ? post
                  : {
                      ...post,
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
