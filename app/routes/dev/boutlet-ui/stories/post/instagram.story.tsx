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

import type { EmbedBlock } from '~/common/types/post-blocks-v1.types';
import { usePostEditorLinkPreviews } from '~/components/domain/post/editor/blocks/use-post-editor-link-previews';
import { PostEditorMediaContext } from '~/components/domain/post/editor/media/post-editor-media-context';
import { usePostEditorMedia } from '~/components/domain/post/editor/media/use-post-editor-media';
import { createPostEditorSchema } from '~/components/domain/post/editor/schema/post-editor-schema';
import { getInitialEditorBlocks } from '~/components/domain/post/editor/serialization/initial-editor-blocks';
import { BoutletEditorView } from '~/components/domain/post/editor/ui/boutlet-editor-view';
import { PostLinkPreviewBlock } from '~/components/domain/post/renderer/components/post-link-preview-block';
import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import {
  InstagramPostEmbed,
  type InstagramPostEmbedProps,
} from '~/components/ui/patterns/instagram-post-embed';
import { ThreadsPostEmbed } from '~/components/ui/patterns/threads-post-embed';
import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import { useTheme } from '~/hooks/use-theme';
import { uiLanguage, UiLocaleProvider, useUiLanguage } from '~/lib/i18n';
import type { ReadContentState } from '~/lib/posts/reads/read-policy';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

const post: EmbedBlock = {
  id: 'workshop-instagram',
  type: 'embed',
  provider: 'instagram',
  url: 'https://www.instagram.com/p/fA9uwTtkSN/',
  shortcode: 'fA9uwTtkSN',
  instagramKind: 'post',
};
const subscribe = () => () => {};
const client = () => true;
const server = () => false;

export function PostInstagramStory() {
  const urlId = useId();
  const [url, setUrl] = useState(post.url!);
  const [position, setPosition] =
    useState<NonNullable<InstagramPostEmbedProps['sourceLinkPosition']>>('below');
  const [language, setLanguage] = useState<'ko' | 'en' | 'ja'>('ko');
  const [width, setWidth] = useState<'mobile' | 'tablet' | 'wide'>('tablet');
  const mounted = useSyncExternalStore(subscribe, client, server);
  return (
    <UiLocaleProvider language={language}>
      <StorySection
        title="Instagram 위젯"
        description="공식 Instagram 포스트·릴스 위젯의 원문 링크, UI 언어와 화면 폭을 확인합니다. /p/ 또는 /reel/ 링크를 입력하세요. 위젯 내부 색상과 언어는 Instagram에서 제공합니다."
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
          <StorySelectControl<NonNullable<InstagramPostEmbedProps['sourceLinkPosition']>>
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
            <InstagramPostEmbed url={url} sourceLinkPosition={position} />
          </div>
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="기존 링크 프리뷰 호환"
        description="기존 Instagram linkPreview 문서도 같은 공식 위젯으로 표시됩니다."
      >
        <PreviewCanvas>
          <PostLinkPreviewBlock
            block={{
              id: 'legacy-instagram-preview',
              type: 'linkPreview',
              url: post.url! + '?igsh=tracking',
              title: post.title,
            }}
          />
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="Threads와 함께 표시"
        description="두 공식 SDK가 같은 페이지에서 사용되는 경우와 위젯 배치 순서를 확인합니다."
      >
        <MetaEmbedsExample />
      </StorySection>
      <StorySection
        title="피드 미리보기"
        description="긴 Instagram 포스트의 최대 높이와 마스크·더보기, 초기 높이 예약을 확인합니다. 더보기로 두 번째 위젯을 표시해도 기존 iframe은 유지됩니다."
      >
        <InstagramFeedExample key={url} url={url} width={width} />
      </StorySection>
      <StorySection
        title="지원하지 않는 링크"
        description="프로필 URL은 포스트 위젯으로 해석하지 않습니다."
      >
        <PreviewCanvas>
          <InstagramPostEmbed url="https://www.instagram.com/instagram/" />
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="Instagram 블록 편집"
        description="링크 수정, 일반 링크 전환, 실행 취소와 URL 자동 감지를 확인하세요. 아래에 URL만 입력한 후 다음 문단으로 이동하면 위젯으로 바뀝니다."
      >
        {mounted ? (
          <InstagramEditorExample />
        ) : (
          <PreviewCanvas>편집기를 준비하고 있어요.</PreviewCanvas>
        )}
      </StorySection>
    </UiLocaleProvider>
  );
}

function InstagramFeedExample({
  url,
  width,
}: {
  url: string;
  width: 'mobile' | 'tablet' | 'wide';
}) {
  const [expanded, setExpanded] = useState(false);
  const [state, setState] = useState<ReadContentState | null>(null);
  const document = useMemo(
    () => ({
      version: 1 as const,
      blocks: [
        {
          ...post,
          id: 'feed-instagram',
          url,
          shortcode: undefined,
          instagramKind: undefined,
        },
        {
          id: 'feed-after',
          type: 'paragraph' as const,
          content: [
            {
              type: 'text' as const,
              text: '더보기를 누르면 다음 Instagram 포스트가 나타납니다.',
            },
          ],
        },
        { ...post, id: 'feed-hidden-instagram' },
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
            clamp={{ lines: 4, expanded, onExpandedChange: setExpanded }}
            onContentStateChange={setState}
          />
        </div>
      </PreviewCanvas>
      <p className="mt-2 text-xs text-muted-foreground">
        본문 준비: {state?.ready ? '완료' : '진행 중'} · 생략:{' '}
        {state?.truncated ? '있음' : '없음'} · 펼침: {state?.expanded ? '예' : '아니오'}
      </p>
    </>
  );
}

function InstagramEditorExample() {
  const language = uiLanguage(useUiLanguage());
  const [theme] = useTheme();
  const schema = useMemo(() => createPostEditorSchema(language), [language]);
  const initialContent = useMemo(
    () =>
      getInitialEditorBlocks({
        structure: {
          version: 1,
          blocks: [post, { id: 'instagram-after', type: 'paragraph', content: [] }],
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
    throw new Error('이 예시는 Instagram 링크 편집만 지원합니다.');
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

function MetaEmbedsExample() {
  const [order, setOrder] = useState<'instagram-first' | 'threads-first'>(
    'instagram-first',
  );
  const [started, setStarted] = useState(false);
  return (
    <>
      <StoryControls>
        <StorySelectControl<'instagram-first' | 'threads-first'>
          label="위젯 순서"
          value={order}
          onValueChange={setOrder}
          options={[
            { label: 'Instagram → Threads', value: 'instagram-first' },
            { label: 'Threads → Instagram', value: 'threads-first' },
          ]}
        />
        <Button appearance="outline" size="sm" onClick={() => setStarted(true)}>
          위젯 표시
        </Button>
      </StoryControls>
      {started && (
        <PreviewCanvas>
          <div className="space-y-6" key={order}>
            {order === 'instagram-first' ? (
              <>
                <InstagramPostEmbed url={post.url!} lazy={false} />
                <ThreadsPostEmbed
                  url="https://www.threads.com/@threads/post/DWjTI0cgH5O"
                  lazy={false}
                />
              </>
            ) : (
              <>
                <ThreadsPostEmbed
                  url="https://www.threads.com/@threads/post/DWjTI0cgH5O"
                  lazy={false}
                />
                <InstagramPostEmbed url={post.url!} lazy={false} />
              </>
            )}
          </div>
        </PreviewCanvas>
      )}
    </>
  );
}
