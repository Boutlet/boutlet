import { en, ja, ko } from '@boutlet/blocknote-core/locales';
import { useCreateBlockNote } from '@boutlet/blocknote-react';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';

import type { EmbedBlock, PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { parseXPostUrl } from '~/common/utils/x-post-url';
import { usePostEditorLinkPreviews } from '~/components/domain/post/editor/blocks/use-post-editor-link-previews';
import { PostEditorMediaContext } from '~/components/domain/post/editor/media/post-editor-media-context';
import { usePostEditorMedia } from '~/components/domain/post/editor/media/use-post-editor-media';
import { createPostEditorSchema } from '~/components/domain/post/editor/schema/post-editor-schema';
import { getInitialEditorBlocks } from '~/components/domain/post/editor/serialization/initial-editor-blocks';
import { BoutletEditorView } from '~/components/domain/post/editor/ui/boutlet-editor-view';
import { LinkPreviewCard } from '~/components/domain/post/renderer/components/link-preview/link-preview-card';
import { PostEmbedBlock } from '~/components/domain/post/renderer/components/post-embed-block';
import { PostLinkPreviewBlock } from '~/components/domain/post/renderer/components/post-link-preview-block';
import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import {
  XPostEmbed,
  type XPostPreviewState,
} from '~/components/ui/patterns/x-post-embed/x-post-embed';
import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import { useTheme } from '~/hooks/use-theme';
import {
  uiLanguage,
  UiLocaleProvider,
  useUiLanguage,
  useUiTranslation,
} from '~/lib/i18n';
import type { ReadContentState } from '~/lib/posts/reads/read-policy';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type SourceLinkPosition = 'above' | 'below' | 'hidden';
const post: EmbedBlock = {
  id: 'workshop-x',
  type: 'embed',
  provider: 'x',
  url: 'https://x.com/jack/status/20',
  statusId: '20',
  title: 'just setting up my twttr',
};
const subscribe = () => () => {};
const client = () => true;
const server = () => false;

export function PostXStory() {
  const urlId = useId();
  const [url, setUrl] = useState(post.url!);
  const [position, setPosition] = useState<SourceLinkPosition>('below');
  const [language, setLanguage] = useState<'ko' | 'en' | 'ja'>('ko');
  const [width, setWidth] = useState<'mobile' | 'tablet' | 'wide'>('tablet');
  const mounted = useSyncExternalStore(subscribe, client, server);
  return (
    <UiLocaleProvider language={language}>
      <StorySection
        title="X 포스트 위젯"
        description="공식 X 위젯의 원문 링크 위치, UI 언어와 화면 폭을 확인합니다. 상단 테마 버튼으로 밝음·어두움 테마를 전환하고, URL을 바꿔 텍스트·사진·영상 포스트와 표시 불가능한 포스트의 대체 링크도 확인하세요."
      >
        <StoryControls>
          <label htmlFor={urlId} className="space-y-1 text-xs">
            <span>포스트 URL</span>
            <Input
              id={urlId}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
          </label>
          <StorySelectControl<SourceLinkPosition>
            label="원문 링크"
            value={position}
            onValueChange={setPosition}
            options={[
              { label: '아래', value: 'below' },
              { label: '위', value: 'above' },
              { label: '숨김', value: 'hidden' },
            ]}
          />
          <StorySelectControl<'ko' | 'en' | 'ja'>
            label="UI 언어"
            value={language}
            onValueChange={setLanguage}
            options={[
              { label: '한국어', value: 'ko' },
              { label: 'English', value: 'en' },
              { label: '日本語', value: 'ja' },
            ]}
          />
          <StorySelectControl<'mobile' | 'tablet' | 'wide'>
            label="화면 폭"
            value={width}
            onValueChange={setWidth}
            options={[
              { label: '모바일 320px', value: 'mobile' },
              { label: '태블릿 640px', value: 'tablet' },
              { label: '데스크톱 960px', value: 'wide' },
            ]}
          />
        </StoryControls>
        <PreviewCanvas>
          <div
            className="mx-auto w-full"
            style={{
              maxWidth: width === 'mobile' ? 320 : width === 'tablet' ? 640 : 960,
            }}
          >
            <XPostEmbed url={url} sourceLinkPosition={position} />
          </div>
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="피드 미리보기와 높이 예약"
        description="긴 X를 본문 미리보기로 자르는 방식과 링크 카드로 접는 방식을 비교합니다. 본문 미리보기의 마스크·더보기와 로딩 높이를 확인하고, 위젯을 숨겼다가 다시 표시해 같은 폭에서 실측 높이가 재사용되는지 확인하세요."
      >
        <XFeedPreviewExample key={url} url={url} width={width} />
      </StorySection>
      <StorySection
        title="실제 피드의 표시량 계산"
        description="X와 유튜브 모두 기존 블록 예산에 포함됩니다. 긴 X의 높이 제한은 더보기로 해제되며, 유튜브는 자르지 않습니다. 측정용 트리에서 위젯을 중복 생성하지 않습니다."
      >
        <XFeedDocumentExample key={url} url={url} width={width} />
      </StorySection>
      <StorySection
        title="포스트 렌더러와 기존 링크 호환"
        description="저장된 X embed와 예전 twitter.com 링크 프리뷰 모두 같은 공식 위젯을 사용합니다. 같은 화면에 여러 위젯을 표시해도 공통 SDK를 공유합니다."
      >
        <div className="grid gap-4 d:grid-cols-2">
          <PreviewCanvas>
            <PostEmbedBlock block={post} />
          </PreviewCanvas>
          <PreviewCanvas>
            <PostLinkPreviewBlock
              block={{
                id: 'legacy-x-preview',
                type: 'linkPreview',
                url: 'https://twitter.com/jack/status/20',
                title: post.title,
              }}
            />
          </PreviewCanvas>
        </div>
      </StorySection>
      <StorySection
        title="유효하지 않은 링크"
        description="프로필·검색·단축 링크는 포스트 위젯으로 해석하지 않습니다. 잘못된 링크에 임의 HTML이나 iframe을 삽입하지 않고 안내를 표시합니다."
      >
        <PreviewCanvas>
          <XPostEmbed url="https://x.com/jack" />
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="X 블록 편집"
        description="링크 수정, 일반 링크 전환, 실행 취소와 URL 자동 감지를 확인하세요. URL만 입력한 뒤 다음 문단으로 이동하면 X 위젯으로 바뀝니다. 문장 안의 링크는 그대로 유지됩니다."
      >
        {mounted ? (
          <XEditorExample />
        ) : (
          <PreviewCanvas>편집기를 준비하고 있어요.</PreviewCanvas>
        )}
      </StorySection>
    </UiLocaleProvider>
  );
}

function XFeedPreviewExample({
  url,
  width,
}: {
  url: string;
  width: 'mobile' | 'tablet' | 'wide';
}) {
  const ui = useUiTranslation();
  const [mode, setMode] = useState<'widget' | 'link'>('widget');
  const [limit, setLimit] = useState<'400' | '480' | '600'>('480');
  const [expanded, setExpanded] = useState(false);
  const [visible, setVisible] = useState(true);
  const [state, setState] = useState<XPostPreviewState | null>(null);
  const expand = useCallback(() => setExpanded(true), []);
  const reportState = useCallback((next: XPostPreviewState) => {
    setState((previous) =>
      previous?.pending === next.pending && previous.truncated === next.truncated
        ? previous
        : next,
    );
  }, []);
  const source = parseXPostUrl(url);
  return (
    <>
      <StoryControls>
        <StorySelectControl<'widget' | 'link'>
          label="접힌 표시 방식"
          value={mode}
          onValueChange={(value) => {
            setMode(value);
            setExpanded(false);
          }}
          options={[
            { label: 'X 본문 미리보기', value: 'widget' },
            { label: '링크 카드', value: 'link' },
          ]}
        />
        <StorySelectControl<'400' | '480' | '600'>
          label="본문 미리보기 최대 높이"
          value={limit}
          onValueChange={setLimit}
          options={[
            { label: '400px', value: '400' },
            { label: '480px', value: '480' },
            { label: '600px', value: '600' },
          ]}
        />
        <Button appearance="outline" size="sm" onClick={() => setExpanded(false)}>
          접힌 상태로
        </Button>
        <Button
          appearance="outline"
          size="sm"
          onClick={() => {
            setState(null);
            setVisible((current) => !current);
          }}
        >
          {visible ? '위젯 숨기기' : '위젯 다시 표시'}
        </Button>
      </StoryControls>
      <PreviewCanvas>
        <div
          className="mx-auto w-full"
          style={{ maxWidth: width === 'mobile' ? 320 : width === 'tablet' ? 640 : 960 }}
        >
          {!visible ? (
            <p className="text-sm text-muted-foreground">
              위젯을 다시 표시해 높이 예약을 확인하세요.
            </p>
          ) : mode === 'link' && !expanded && source ? (
            <div className="mx-auto max-w-137.5 space-y-2">
              <LinkPreviewCard
                data={{
                  url: source.url,
                  title: url === post.url ? post.title : undefined,
                  siteName: 'X',
                  status: 'success',
                }}
              />
              <Button appearance="ghost" tone="brand" size="sm" onClick={expand}>
                {ui('posts.readMore_5eec8')}
              </Button>
            </div>
          ) : (
            <>
              <XPostEmbed
                url={url}
                preview={
                  expanded ? undefined : { maxHeight: Number(limit), onExpand: expand }
                }
                onPreviewStateChange={reportState}
              />
              {!expanded && (
                <div className="mx-auto mt-1 h-8 max-w-137.5">
                  {state?.truncated && !state.pending && (
                    <Button appearance="ghost" tone="brand" size="sm" onClick={expand}>
                      {ui('posts.readMore_5eec8')}
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </PreviewCanvas>
      {mode === 'widget' && visible && (
        <p className="mt-2 text-xs text-muted-foreground">
          로딩: {state ? (state.pending ? '진행 중' : '완료') : '준비 중'} · 높이 제한:{' '}
          {state?.truncated ? '있음' : '없음'} · 펼침: {expanded ? '예' : '아니오'}
        </p>
      )}
    </>
  );
}

function XFeedDocumentExample({
  url,
  width,
}: {
  url: string;
  width: 'mobile' | 'tablet' | 'wide';
}) {
  const [expanded, setExpanded] = useState(false);
  const [contentState, setContentState] = useState<ReadContentState | null>(null);
  const document = useMemo<PostDocumentV1>(
    () => ({
      version: 1,
      blocks: [
        {
          ...post,
          id: 'feed-x',
          url,
          statusId: undefined,
          title: url === post.url ? post.title : undefined,
        },
        {
          id: 'feed-youtube',
          type: 'embed',
          provider: 'youtube',
          url: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
        },
        {
          id: 'feed-after',
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: '위젯 뒤의 본문도 기존 표시량 계산에 따라 유지됩니다. 더보기를 누르면 아래 X 위젯도 나타납니다.',
            },
          ],
        },
        { ...post, id: 'feed-hidden-x' },
      ],
    }),
    [url],
  );
  return (
    <>
      <StoryControls>
        <Button appearance="outline" size="sm" onClick={() => setExpanded(false)}>
          접힌 상태로
        </Button>
      </StoryControls>
      <PreviewCanvas>
        <div
          className="mx-auto w-full"
          style={{ maxWidth: width === 'mobile' ? 320 : width === 'tablet' ? 640 : 960 }}
        >
          <PostDocumentRenderer
            document={document}
            presentation={{ variant: 'feed' }}
            clamp={{ lines: 7, expanded, onExpandedChange: setExpanded }}
            onContentStateChange={setContentState}
          />
        </div>
      </PreviewCanvas>
      <p className="mt-2 text-xs text-muted-foreground">
        본문 준비: {contentState?.ready ? '완료' : '진행 중'} · 생략:{' '}
        {contentState?.truncated ? '있음' : '없음'} · 펼침:{' '}
        {contentState?.expanded ? '예' : '아니오'}
      </p>
    </>
  );
}

function XEditorExample() {
  const language = uiLanguage(useUiLanguage());
  const [theme] = useTheme();
  const schema = useMemo(() => createPostEditorSchema(language), [language]);
  const initialContent = useMemo(
    () =>
      getInitialEditorBlocks({
        structure: {
          version: 1,
          blocks: [post, { id: 'x-after', type: 'paragraph', content: [] }],
        },
      }),
    [],
  );
  const editor = useCreateBlockNote(
    {
      schema,
      dictionary: language === 'en' ? en : language === 'ja' ? ja : ko,
      initialContent,
    },
    [schema, language],
  );
  const getEditor = useCallback(() => editor, [editor]);
  const editorMedia = usePostEditorMedia({ viewerId: 'workshop-only', getEditor });
  const bindEditor = editorMedia.bindEditor;
  useEffect(() => bindEditor(editor), [bindEditor, editor]);
  const refuseUpload = async () => {
    throw new Error('이 예시는 X 포스트 링크 편집만 지원합니다.');
  };
  const media = {
    ...editorMedia,
    uploadFile: refuseUpload,
    insertFiles: refuseUpload,
    appendFiles: refuseUpload,
    retryUpload: async () => {},
    refreshFile: async () => {},
  };
  const [document, setDocument] = useState(editor.document);
  usePostEditorLinkPreviews(editor);
  return (
    <>
      <PreviewCanvas>
        <PostEditorMediaContext.Provider value={media}>
          <BoutletEditorView
            editor={editor}
            theme={theme ?? 'light'}
            onChange={() => setDocument(editor.document)}
            className="mx-auto max-w-3xl"
          />
        </PostEditorMediaContext.Provider>
      </PreviewCanvas>
      <details className="mt-3">
        <summary className="cursor-pointer text-xs text-muted-foreground">
          현재 편집기 JSON
        </summary>
        <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-muted p-3 text-xs">
          {JSON.stringify(document, null, 2)}
        </pre>
      </details>
    </>
  );
}
