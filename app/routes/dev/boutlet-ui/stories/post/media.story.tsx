import { useEffect, useRef, useState } from 'react';

import type { ImageBlock, LinkPreviewStatus } from '~/common/types/post-blocks-v1.types';
import { PostBlockRenderer } from '~/components/domain/post/renderer/post-block-renderer';
import type { RenderFilesById } from '~/components/domain/post/renderer/types/post-renderer.types';
import { LazyImage } from '~/components/ui/patterns/lazy-image';
import { Button } from '~/components/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/primitives/dialog';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';
import { filesById, image, IMAGE_URL, linkPreview, video } from './fixtures';

type ImageState = 'ready' | 'missing' | 'error' | 'refresh';
type ImageAlignment = NonNullable<ImageBlock['align']>;

function withFileUrl(fileId: string, url: string): RenderFilesById {
  const file = filesById[fileId];
  return {
    [fileId]: {
      ...file,
      publicUrl: url,
      renderCache: {
        ...file.renderCache,
        original: { ...file.renderCache?.original, url },
      },
    },
  };
}

export function PostImageStory() {
  const [state, setState] = useState<ImageState>('ready');
  const [alignment, setAlignment] = useState<ImageAlignment>('stretch');
  const [maxHeight, setMaxHeight] = useState('360');
  const [recovered, setRecovered] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [fullscreen, setFullscreen] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const finishRefresh = useRef<(() => void) | null>(null);

  useEffect(() => () => finishRefresh.current?.(), []);

  const selectState = (next: ImageState) => {
    finishRefresh.current?.();
    finishRefresh.current = null;
    setState(next);
    setRecovered(false);
    setRefreshing(false);
    setAttempt((value) => value + 1);
  };
  const refreshFile = () =>
    new Promise<void>((resolve) => {
      setRefreshing(true);
      finishRefresh.current = resolve;
    });
  const completeRefresh = () => {
    setRecovered(true);
    setRefreshing(false);
    finishRefresh.current?.();
    finishRefresh.current = null;
  };
  const storyFiles =
    state === 'missing'
      ? {}
      : state === 'ready' || recovered
        ? filesById
        : withFileUrl(image.fileId, '/__bui/fixtures/missing-image.svg');

  return (
    <>
      <StorySection
        title="이미지와 캡션"
        description="로컬 이미지를 사용합니다. 갱신 예시는 실패 후 로딩 상태를 유지하며, 갱신 완료를 누르면 정상 이미지로 바뀝니다."
      >
        <StoryControls>
          <StorySelectControl<ImageState>
            label="이미지 상태"
            options={[
              { label: '정상', value: 'ready' },
              { label: '파일 없음', value: 'missing' },
              { label: '불러오기 실패', value: 'error' },
              { label: 'URL 갱신', value: 'refresh' },
            ]}
            value={state}
            onValueChange={selectState}
          />
          <StorySelectControl<ImageAlignment>
            label="정렬"
            options={[
              { label: '전체 폭', value: 'stretch' },
              { label: '왼쪽', value: 'left' },
              { label: '가운데', value: 'center' },
              { label: '오른쪽', value: 'right' },
            ]}
            value={alignment}
            onValueChange={setAlignment}
          />
          <StorySelectControl
            label="최대 높이"
            options={['180', '360', '540'].map((value) => ({
              label: `${value}px`,
              value,
            }))}
            value={maxHeight}
            onValueChange={setMaxHeight}
          />
          {state === 'refresh' && (
            <Button appearance="soft" disabled={!refreshing} onClick={completeRefresh}>
              갱신 완료
            </Button>
          )}
          <Button appearance="outline" tone="neutral" onClick={() => selectState(state)}>
            다시 보기
          </Button>
        </StoryControls>
        <p className="mb-3 text-sm text-muted-foreground" role="status">
          {refreshing
            ? '새 이미지 URL을 기다리는 중입니다.'
            : recovered
              ? 'URL 갱신 후 이미지가 복구되었습니다.'
              : '이미지를 누르면 크게 볼 수 있습니다.'}
        </p>
        <PreviewCanvas>
          <PostBlockRenderer
            key={attempt}
            block={{
              ...image,
              align: alignment,
              props: { width: alignment === 'stretch' ? 960 : 420 },
            }}
            assets={{ filesById: storyFiles }}
            media={{
              maxHeight: Number(maxHeight),
              onRefreshFile: state === 'refresh' ? refreshFile : undefined,
              onImageFullscreen: ({ url }) => setFullscreen(url),
            }}
          />
        </PreviewCanvas>
      </StorySection>
      <Dialog
        open={fullscreen !== null}
        onOpenChange={(open) => {
          if (!open) setFullscreen(null);
        }}
      >
        <DialogContent size="lg" closeButtonProps={{ 'aria-label': '닫기' }}>
          <DialogHeader>
            <DialogTitle>이미지 크게 보기</DialogTitle>
          </DialogHeader>
          <LazyImage
            src={fullscreen ?? IMAGE_URL}
            alt={image.alt ?? ''}
            imageClassName="h-auto w-full"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

type VideoState = 'ready' | 'processing' | 'missing' | 'error';

export function PostVideoStory() {
  const [state, setState] = useState<VideoState>('ready');
  const [autoplay, setAutoplay] = useState(false);
  const storyFiles =
    state === 'ready'
      ? filesById
      : state === 'missing'
        ? {}
        : state === 'error'
          ? withFileUrl(video.fileId, '/__bui/fixtures/missing-video.mp4')
          : {
              [video.fileId]: {
                ...filesById[video.fileId],
                publicUrl: null,
                renderCache: null,
              },
            };

  return (
    <StorySection
      title="영상과 재생 상태"
      description="2초 길이의 로컬 생성 영상입니다. 처리 중, 파일 없음, 불러오기 실패를 전환하고 실제 재생을 확인합니다."
    >
      <StoryControls>
        <StorySelectControl<VideoState>
          label="영상 상태"
          options={[
            { label: '정상', value: 'ready' },
            { label: '처리 중', value: 'processing' },
            { label: '파일 없음', value: 'missing' },
            { label: '불러오기 실패', value: 'error' },
          ]}
          value={state}
          onValueChange={setState}
        />
        <Button
          appearance="soft"
          tone="neutral"
          aria-pressed={autoplay}
          onClick={() => setAutoplay(!autoplay)}
        >
          자동 재생: {autoplay ? '사용' : '사용 안 함'}
        </Button>
      </StoryControls>
      <PreviewCanvas>
        <PostBlockRenderer
          key={`${state}-${autoplay}`}
          block={{ ...video, autoplay }}
          assets={{ filesById: storyFiles }}
          media={{ maxHeight: 320 }}
        />
      </PreviewCanvas>
    </StorySection>
  );
}

export function PostLinkPreviewStory() {
  const [status, setStatus] = useState<LinkPreviewStatus>('success');
  const [withImage, setWithImage] = useState(true);
  return (
    <>
      <StorySection
        title="링크 미리보기"
        description="메타 정보 상태와 대표 이미지 유무를 바꿔 확인합니다. 링크는 로컬 문서 예시로 이동합니다."
      >
        <StoryControls>
          <StorySelectControl<LinkPreviewStatus>
            label="가져오기 상태"
            options={[
              { label: '정상', value: 'success' },
              { label: '대기 중', value: 'pending' },
              { label: '실패', value: 'failed' },
              { label: '차단됨', value: 'blocked' },
            ]}
            value={status}
            onValueChange={setStatus}
          />
          <Button
            appearance="soft"
            tone="neutral"
            aria-pressed={withImage}
            onClick={() => setWithImage(!withImage)}
          >
            이미지: {withImage ? '포함' : '없음'}
          </Button>
        </StoryControls>
        <PreviewCanvas>
          <PostBlockRenderer
            block={{
              ...linkPreview,
              status,
              image: withImage ? linkPreview.image : undefined,
            }}
            media={{ linkPreviewMaxHeight: 200 }}
          />
        </PreviewCanvas>
      </StorySection>
      <StorySection title="메타 정보가 없는 링크">
        <PreviewCanvas>
          <PostBlockRenderer
            block={{ id: 'bare-link', type: 'linkPreview', url: '/__bui/post/document' }}
          />
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
