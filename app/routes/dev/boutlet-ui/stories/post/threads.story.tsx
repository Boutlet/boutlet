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
  ThreadsPostEmbed,
  type ThreadsPostEmbedProps,
} from '~/components/ui/patterns/threads-post-embed';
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
  id: 'workshop-threads',
  type: 'embed',
  provider: 'threads',
  url: 'https://www.threads.com/@threads/post/DWjTI0cgH5O',
  shortcode: 'DWjTI0cgH5O',
};
const subscribe = () => () => {};
const client = () => true;
const server = () => false;

export function PostThreadsStory() {
  const urlId = useId();
  const [url, setUrl] = useState(post.url!);
  const [position, setPosition] =
    useState<NonNullable<ThreadsPostEmbedProps['sourceLinkPosition']>>('below');
  const [language, setLanguage] = useState<'ko' | 'en' | 'ja'>('ko');
  const [width, setWidth] = useState<'mobile' | 'tablet' | 'wide'>('tablet');
  const mounted = useSyncExternalStore(subscribe, client, server);
  return (
    <UiLocaleProvider language={language}>
      <StorySection
        title="Threads 위젯"
        description="공식 Threads 위젯, 원문 링크 위치·언어·화면 폭과 테마를 확인합니다. 공개 포스트 URL을 입력하며, 지원하지 않거나 삭제된 포스트의 원문 링크도 확인하세요."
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
          <StorySelectControl<NonNullable<ThreadsPostEmbedProps['sourceLinkPosition']>>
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
            <ThreadsPostEmbed url={url} sourceLinkPosition={position} />
          </div>
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="기존 링크 프리뷰 호환"
        description="기존 threads.net 링크와 linkPreview 문서도 같은 공식 위젯으로 표시됩니다."
      >
        <PreviewCanvas>
          <PostLinkPreviewBlock
            block={{
              id: 'legacy-threads-preview',
              type: 'linkPreview',
              url: post.url!.replace('threads.com', 'threads.net'),
              title: post.title,
            }}
          />
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="공유 링크 호환"
        description="에디터에 /share/ 링크를 붙여넣으면 실제 포스트 주소를 조회합니다. 이 예시는 서버에서 이미 확인한 공유 링크 리소스로 기존 카드가 위젯으로 표시되는 상태입니다."
      >
        <PreviewCanvas>
          <PostDocumentRenderer
            document={{
              version: 1,
              blocks: [
                {
                  id: 'resolved-share',
                  type: 'linkPreview',
                  url: 'https://www.threads.com/share/QLje76jNi/',
                  linkPreviewId: 'threads-share',
                },
              ],
            }}
            assets={{
              linkPreviewsById: {
                'threads-share': {
                  url: 'https://www.threads.com/share/QLje76jNi/',
                  normalizedUrl:
                    'https://www.threads.com/@hyunbbai.com.me/post/DeA7NvpFMP4',
                  status: 'SUCCESS',
                },
              },
            }}
          />
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="피드 미리보기"
        description="긴 Threads 포스트의 최대 높이와 마스크·더보기, 초기 높이 예약을 확인합니다. 더보기로 두 번째 위젯을 표시해도 기존 iframe은 유지됩니다."
      >
        <ThreadsFeedExample key={url} url={url} width={width} />
      </StorySection>
      <StorySection
        title="지원하지 않는 링크"
        description="프로필 URL은 포스트 위젯으로 해석하지 않습니다."
      >
        <PreviewCanvas>
          <ThreadsPostEmbed url="https://www.threads.com/@threads" />
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="Threads 블록 편집"
        description="링크 수정, 일반 링크 전환, 실행 취소와 URL 자동 감지를 확인하세요. 아래에 URL만 입력한 후 다음 문단으로 이동하면 위젯으로 바뀝니다."
      >
        {mounted ? (
          <ThreadsEditorExample />
        ) : (
          <PreviewCanvas>편집기를 준비하고 있어요.</PreviewCanvas>
        )}
      </StorySection>
    </UiLocaleProvider>
  );
}

function ThreadsFeedExample({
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
        { ...post, id: 'feed-threads', url, shortcode: undefined },
        {
          id: 'feed-after',
          type: 'paragraph' as const,
          content: [
            {
              type: 'text' as const,
              text: '더보기를 누르면 다음 Threads 포스트가 나타납니다.',
            },
          ],
        },
        { ...post, id: 'feed-hidden-threads' },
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

function ThreadsEditorExample() {
  const language = uiLanguage(useUiLanguage());
  const [theme] = useTheme();
  const schema = useMemo(() => createPostEditorSchema(language), [language]);
  const initialContent = useMemo(
    () =>
      getInitialEditorBlocks({
        structure: {
          version: 1,
          blocks: [post, { id: 'threads-after', type: 'paragraph', content: [] }],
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
    throw new Error('이 예시는 Threads 링크 편집만 지원합니다.');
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
