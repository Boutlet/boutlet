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
import { longTextDocument } from './fixtures';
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

export function PostItemStory() {
  const [variant, setVariant] = useState<PostCardVariant>('standard');
  const [roundState, setRoundState] = useState<PostRoundState>('OPEN');
  const [narrow, setNarrow] = useState(false);
  const [longBody, setLongBody] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState('');
  const fixture = createPostCardFixture(variant, 'NOTE', roundState);
  const post = longBody
    ? {
        ...fixture,
        document: {
          ...fixture.document,
          structure: longTextDocument as unknown as typeof fixture.document.structure,
        },
      }
    : fixture;

  return (
    <StorySection
      title="포스트 아이템 카드"
      description="작성자·본문·액션을 포함한 실제 NOTE 카드입니다. V2의 요약 인용과 Signal의 도움 요청 한 줄, 일반 포스트의 긴 본문 접기·펼치기를 확인할 수 있습니다."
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
          <StorySelectControl<PostRoundState>
            label="모집 상태"
            options={postRoundStateOptions}
            value={roundState}
            onValueChange={setRoundState}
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
        {variant !== 'bout' && (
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
        )}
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
