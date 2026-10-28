import { useMemo, useState } from 'react';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import type {
  ImageBlock,
  ImageCarouselBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import { PostItemContent } from '~/components/domain/post/post-item/components/post-item-content';
import {
  postFeedItemMediaBleedClassName,
  postItemCarouselGutterClassName,
} from '~/components/domain/post/post-item/post-feed-item-class';
import { PostImageCarouselBlock } from '~/components/domain/post/renderer/components/post-image-carousel-block';
import type { PostI18nLocale } from '~/components/domain/post/renderer/types/post-renderer.types';
import { Button } from '~/components/ui/primitives/button';
import { UiLocaleProvider } from '~/lib/i18n';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';
import { text } from './fixtures';
import {
  type CarouselFixtureAspect,
  type CarouselFixtureResourceState,
  makeImageCarouselFixture,
} from './image-carousel-fixtures';

type Alignment = NonNullable<ImageCarouselBlock['align']>;
type DocumentShape = 'single-carousel' | 'carousel-image' | 'two-carousels';
type PostPresentation = 'feed' | 'article';
type PaginationPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';
const shapeDescriptions: Record<DocumentShape, string> = {
  'single-carousel': 'Carousel 한 개는 사진 장수와 관계없이 이미지 블록 하나로 셉니다.',
  'carousel-image':
    'Carousel 한 개와 Image 한 개를 함께 사용하면 미디어 블록이 두 개입니다.',
  'two-carousels':
    'Carousel 두 개는 각각의 사진 장수와 관계없이 미디어 블록 두 개로 셉니다.',
};
const noopRefresh = async () => undefined;

function makeDocumentExample({
  count,
  captions,
  resourceState,
  aspect,
  shape,
  storedWidth,
}: {
  count: number;
  captions: boolean;
  resourceState: CarouselFixtureResourceState;
  aspect: CarouselFixtureAspect;
  shape: DocumentShape;
  storedWidth?: number;
}): { post: SafePost; resources: HomePostsResources } {
  const id = `bui-carousel-document-${shape}`;
  const primary = makeImageCarouselFixture({
    id: `${id}-first`,
    count,
    captions,
    resourceState,
    aspect,
  });
  primary.block.props = { width: storedWidth };
  const secondary = makeImageCarouselFixture({
    id: `${id}-second`,
    count: 2,
    captions,
    resourceState,
    aspect,
  });
  const i18nByBlockId = { ...primary.i18nByBlockId };
  const document: PostDocumentV1 = {
    version: 1,
    blocks: [
      {
        id: `${id}-intro`,
        type: 'paragraph',
        content: text(
          '같은 풍경을 여러 관점에서 담았어요. 사진을 넘기거나 선택한 이미지를 크게 볼 수 있어요.',
        ),
      },
      primary.block,
    ],
  };
  i18nByBlockId[`${id}-intro`] = {
    content: {
      en: 'A few perspectives on the same landscape. Swipe through the photos or open one full screen.',
      ja: '同じ風景をいろいろな視点から。写真をスワイプしたり、全画面で表示したりできます。',
    },
  };
  if (shape === 'carousel-image') {
    const image: ImageBlock = {
      id: `${id}-image-block`,
      type: 'image',
      fileId: primary.block.items[0].fileId,
      align: 'center',
      alt: primary.block.items[0].alt,
      caption: captions ? text('기존 이미지 블록은 그대로 사용할 수 있어요.') : undefined,
    };
    document.blocks.push(image);
    if (captions)
      i18nByBlockId[image.id] = {
        caption: {
          en: 'The original image block still works alongside a carousel.',
          ja: 'これまでの画像ブロックも、カルーセルと一緒に使えます。',
        },
      };
  }
  if (shape === 'two-carousels') {
    document.blocks.push(secondary.block);
    Object.assign(i18nByBlockId, secondary.i18nByBlockId);
  }
  for (let index = 0; index < 4; index += 1) {
    const blockId = `${id}-paragraph-${index + 1}`;
    document.blocks.push({
      id: blockId,
      type: 'paragraph',
      content: text(
        `${index + 1}. 같은 사진도 보는 순서와 맥락에 따라 다르게 읽혀요. 피드에서는 펼치기를 통해 이어지는 본문을 확인할 수 있어요.`,
      ),
    });
    i18nByBlockId[blockId] = {
      content: {
        en: `${index + 1}. The order and context can change how we read an image. Expand the feed preview to keep reading.`,
        ja: `${index + 1}. 写真は順番や文脈によって見え方が変わります。フィードを展開すると、本文の続きを読めます。`,
      },
    };
  }
  const type = shape === 'single-carousel' ? 'NOTE' : 'ARTICLE';
  return {
    post: {
      id,
      type,
      lang: 'ko',
      accessMode: 'FREE',
      title: null,
      previewText: '같은 풍경을 여러 관점에서 담았어요.',
      i18n: null,
      authorId: 'bui-carousel-author',
      author: { displayName: '지윤', handle: 'jiyoon', currentAvatar: null },
      channel: {
        name: '풍경을 기록해요',
        i18n: { name: { en: 'Field notes', ja: '風景の記録' } },
      },
      publishedAt: '2026-09-10T00:00:00.000Z',
      document: { structure: document, i18nByBlockId },
    } as unknown as SafePost,
    resources: {
      filesById: {
        ...primary.filesById,
        ...(shape === 'two-carousels' ? secondary.filesById : {}),
      },
      linkPreviewsById: {},
      codeHtmlsByPostId: {},
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    },
  };
}

export function PostImageCarouselStory() {
  const [count, setCount] = useState('3');
  const [resourceState, setResourceState] =
    useState<CarouselFixtureResourceState>('ready');
  const [aspect, setAspect] = useState<CarouselFixtureAspect>('mixed');
  const [language, setLanguage] = useState<PostI18nLocale>('ko');
  const [width, setWidth] = useState('520');
  const [maxHeight, setMaxHeight] = useState('360');
  const [alignment, setAlignment] = useState<Alignment>('center');
  const [captions, setCaptions] = useState(true);
  const [showCounter, setShowCounter] = useState(false);
  const [showPagination, setShowPagination] = useState(false);
  const [edgeAligned, setEdgeAligned] = useState(true);
  const [paginationPosition, setPaginationPosition] =
    useState<PaginationPosition>('bottom-center');
  const [reset, setReset] = useState(0);
  const [remount, setRemount] = useState(0);
  const [shape, setShape] = useState<DocumentShape>('single-carousel');
  const [storedWidth, setStoredWidth] = useState('auto');
  const [presentation, setPresentation] = useState<PostPresentation>('feed');
  const [expanded, setExpanded] = useState(false);
  const fixture = useMemo(
    () =>
      makeImageCarouselFixture({
        id: `bui-carousel-playground-${reset}`,
        count: Number(count),
        captions,
        resourceState,
        aspect,
      }),
    [reset, count, captions, resourceState, aspect],
  );
  const documentExample = useMemo(
    () =>
      makeDocumentExample({
        count: Number(count),
        captions,
        resourceState,
        aspect,
        shape,
        storedWidth: storedWidth === 'auto' ? undefined : Number(storedWidth),
      }),
    [count, captions, resourceState, aspect, shape, storedWidth],
  );

  return (
    <>
      <StorySection
        title="이미지 슬라이드"
        description="비율이 다른 로컬 이미지를 최대 높이 안에서 각 사진의 비율과 폭을 유지해 나란히 표시하며, 옆 사진이 살짝 보입니다. 좌우 버튼은 사진 가운데에 겹쳐 모바일에서는 숨기고, 태블릿에서는 항상, 데스크톱에서는 hover·포커스 때 표시합니다. 사진을 누르면 한 장씩 전체보기로 열리고, 전체보기의 좌우 버튼은 모바일에서는 숨기고 태블릿 이상에서는 항상 표시합니다. 페이지 점은 기본적으로 숨기며, 켜면 이미지 밖에 표시됩니다. 전체 화면에서는 뷰포트 하단 가운데에 고정됩니다. 양끝 맞춤이 기본 적용되어 첫 사진은 왼쪽, 마지막 사진은 오른쪽에 맞춰집니다. 중간 사진은 가운데에 배치하되 좁거나 짧은 트랙에서는 경계를 보정합니다. 전체 화면과 편집기는 기존 정렬을 유지합니다. 기존 캡션 데이터가 있어도 캐러셀에서는 표시하지 않습니다."
      >
        <StoryControls>
          <StorySelectControl
            label="이미지 수"
            options={['1', '3', '8', '20'].map((value) => ({
              label: `${value}장`,
              value,
            }))}
            value={count}
            onValueChange={setCount}
          />
          <StorySelectControl<CarouselFixtureResourceState>
            label="이미지 상태"
            options={[
              { label: '모두 정상', value: 'ready' },
              { label: '정상 + NSFW + 파일 없음', value: 'mixed' },
              { label: '모두 NSFW 차단', value: 'blocked' },
              { label: '모두 파일 없음', value: 'missing' },
            ]}
            value={resourceState}
            onValueChange={setResourceState}
          />
          <StorySelectControl<CarouselFixtureAspect>
            label="이미지 비율"
            options={[
              { label: '가로·세로·정사각형 혼합', value: 'mixed' },
              { label: '가로', value: 'landscape' },
              { label: '세로', value: 'portrait' },
              { label: '정사각형', value: 'square' },
            ]}
            value={aspect}
            onValueChange={setAspect}
          />
          <StorySelectControl<PostI18nLocale>
            label="UI·본문 언어"
            options={[
              { label: '한국어 · 원문', value: 'ko' },
              { label: 'English · 번역', value: 'en' },
              { label: '日本語 · 번역', value: 'ja' },
            ]}
            value={language}
            onValueChange={setLanguage}
          />
          <StorySelectControl
            label="본문 폭"
            options={['320', '520', '720'].map((value) => ({
              label: `${value}px`,
              value,
            }))}
            value={width}
            onValueChange={setWidth}
          />
          <StorySelectControl
            label="최대 높이"
            options={['180', '360', '560'].map((value) => ({
              label: `${value}px`,
              value,
            }))}
            value={maxHeight}
            onValueChange={setMaxHeight}
          />
          <StorySelectControl
            label="저장된 슬라이드 폭"
            options={[
              { label: '지정 없음', value: 'auto' },
              { label: '160px · 작은 이미지', value: '160' },
              { label: '500px · 기존 문서', value: '500' },
            ]}
            value={storedWidth}
            onValueChange={setStoredWidth}
          />
          <StorySelectControl<Alignment>
            label="정렬"
            options={[
              { label: '가운데', value: 'center' },
              { label: '왼쪽', value: 'left' },
              { label: '오른쪽', value: 'right' },
              { label: '전체 폭', value: 'stretch' },
            ]}
            value={alignment}
            onValueChange={setAlignment}
          />
          <StorySelectControl<PaginationPosition>
            label="페이지 표시 위치"
            options={[
              { label: '위 · 왼쪽', value: 'top-left' },
              { label: '위 · 가운데', value: 'top-center' },
              { label: '위 · 오른쪽', value: 'top-right' },
              { label: '아래 · 왼쪽', value: 'bottom-left' },
              { label: '아래 · 가운데', value: 'bottom-center' },
              { label: '아래 · 오른쪽', value: 'bottom-right' },
            ]}
            value={paginationPosition}
            onValueChange={setPaginationPosition}
          />
          <Button
            appearance="soft"
            tone="neutral"
            aria-pressed={showCounter}
            onClick={() => setShowCounter((value) => !value)}
          >
            장수: {showCounter ? '표시' : '숨김'}
          </Button>
          <Button
            appearance="soft"
            tone="neutral"
            aria-pressed={showPagination}
            onClick={() => setShowPagination((value) => !value)}
          >
            페이지 점: {showPagination ? '표시' : '숨김'}
          </Button>
          <Button
            appearance="soft"
            tone="neutral"
            aria-pressed={edgeAligned}
            onClick={() => setEdgeAligned((value) => !value)}
          >
            양끝 맞춤: {edgeAligned ? '사용' : '사용 안 함'}
          </Button>
          <Button
            appearance="soft"
            tone="neutral"
            aria-pressed={captions}
            onClick={() => setCaptions(!captions)}
          >
            기존 캡션 데이터: {captions ? '있음' : '없음'}
          </Button>
          <Button
            appearance="outline"
            tone="neutral"
            onClick={() => setReset((value) => value + 1)}
          >
            첫 이미지부터
          </Button>
          <Button
            appearance="outline"
            tone="neutral"
            onClick={() => setRemount((value) => value + 1)}
          >
            재마운트 · 위치 유지
          </Button>
        </StoryControls>
        <p className="mb-3 text-xs leading-5 text-muted-foreground">
          {resourceState === 'mixed'
            ? '두 번째 사진은 성인 콘텐츠 안내, 세 번째 사진은 파일 없음 상태입니다. 차단된 이미지도 순서와 전체 장수에 포함됩니다.'
            : '혼합 비율에서 세로 사진의 폭과 옆 사진의 peek를 확인하세요. 페이지 점을 켜면 활성 페이지가 pill로 강조됩니다. 장수와 페이지 점은 기본적으로 숨깁니다. 이미지 한 장일 때는 이동 버튼과 페이지 표시가 숨겨집니다.'}
        </p>
        <UiLocaleProvider language={language}>
          <PreviewCanvas className="p-3 t:p-6">
            <div
              lang={language}
              className="mx-auto max-w-full"
              style={{ width: Number(width) }}
            >
              <PostImageCarouselBlock
                key={remount}
                block={{
                  ...fixture.block,
                  align: alignment,
                  props: {
                    width: storedWidth === 'auto' ? undefined : Number(storedWidth),
                  },
                }}
                filesById={fixture.filesById}
                i18nByBlockId={fixture.i18nByBlockId}
                i18nLocale={language}
                maxHeight={Number(maxHeight)}
                userPostsType="none"
                showCounter={showCounter}
                showPagination={showPagination}
                edgeAligned={edgeAligned}
                paginationPosition={paginationPosition}
              />
            </div>
          </PreviewCanvas>
        </UiLocaleProvider>
      </StorySection>
      <StorySection
        title="포스트 문서에서 사용하기"
        description="위 이미지 수·상태·비율·기존 캡션 데이터·언어·폭 옵션을 같은 문서에 적용합니다. 실제 포스트 캐러셀에서는 양끝 맞춤이 기본 적용됩니다. 페이지 점과 캡션은 표시하지 않으며 일반 Image 블록의 캡션은 유지합니다. 피드와 상세 본문 모두 모바일에서는 캐러셀 뷰포트가 본문 여백을 넘어 카드 양끝까지 이어지고, 첫 사진의 왼쪽과 마지막 사진의 오른쪽에만 본문과 같은 20px 여백을 유지합니다. 각 사진의 작은 모서리 반경도 유지합니다. 태블릿 이상 피드에서는 ARTICLE 썸네일과 같은 8px 여백까지 뷰포트를 넓히고, 첫 사진과 마지막 사진은 본문의 20px 여백에 맞춥니다. 상세 본문에서는 본문 폭 안에 표시합니다. 피드의 펼치기, 원문·번역 전환과 상세 본문을 비교합니다. 업로드와 조회수 기록, 서버 갱신 요청은 실행하지 않습니다."
      >
        <StoryControls>
          <StorySelectControl<DocumentShape>
            label="포스트 구성"
            options={[
              { label: 'NOTE · Carousel 한 개', value: 'single-carousel' },
              { label: 'ARTICLE · Carousel + Image', value: 'carousel-image' },
              { label: 'ARTICLE · Carousel 두 개', value: 'two-carousels' },
            ]}
            value={shape}
            onValueChange={(value) => {
              setShape(value);
              setExpanded(false);
            }}
          />
          <StorySelectControl<PostPresentation>
            label="표시 위치"
            options={[
              { label: '피드 · 펼치기', value: 'feed' },
              { label: '상세 본문', value: 'article' },
            ]}
            value={presentation}
            onValueChange={(value) => {
              setPresentation(value);
              setExpanded(false);
            }}
          />
          <Button
            appearance="outline"
            tone="neutral"
            disabled={presentation !== 'feed' || !expanded}
            onClick={() => setExpanded(false)}
          >
            미리보기로 접기
          </Button>
        </StoryControls>
        <p className="mb-3 text-xs leading-5 text-muted-foreground">
          {shapeDescriptions[shape]} 기존 이미지 블록과 슬라이드를 함께 사용할 수
          있습니다.
        </p>
        <UiLocaleProvider language={language}>
          <PreviewCanvas className="p-3 t:p-6">
            <div
              lang={language}
              className="mx-auto max-w-full"
              style={{ width: Number(width) }}
            >
              <div
                className={cn(
                  'space-y-4 rounded-2xl border border-border bg-surface-raised p-5',
                  postItemCarouselGutterClassName,
                  presentation === 'feed' && postFeedItemMediaBleedClassName,
                )}
              >
                <span className="inline-flex rounded-md bg-neutral-soft px-2 py-1 text-[11px] font-semibold text-muted-foreground">
                  {documentExample.post.type}
                </span>
                <PostItemContent
                  key={shape}
                  post={documentExample.post}
                  language={language}
                  resources={documentExample.resources}
                  refreshFiles={noopRefresh}
                  presentation={presentation}
                  expanded={expanded}
                  onExpandedChange={setExpanded}
                />
              </div>
            </div>
          </PreviewCanvas>
        </UiLocaleProvider>
      </StorySection>
    </>
  );
}
