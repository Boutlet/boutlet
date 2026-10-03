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
import { parseNotionUrl } from '~/common/utils/notion-url';
import { usePostEditorLinkPreviews } from '~/components/domain/post/editor/blocks/use-post-editor-link-previews';
import { PostEditorMediaContext } from '~/components/domain/post/editor/media/post-editor-media-context';
import { usePostEditorMedia } from '~/components/domain/post/editor/media/use-post-editor-media';
import { createPostEditorSchema } from '~/components/domain/post/editor/schema/post-editor-schema';
import { getInitialEditorBlocks } from '~/components/domain/post/editor/serialization/initial-editor-blocks';
import { BoutletEditorView } from '~/components/domain/post/editor/ui/boutlet-editor-view';
import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import {
  NotionEmbed,
  type NotionEmbedProps,
} from '~/components/ui/patterns/notion-embed';
import { Input } from '~/components/ui/primitives/input';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useTheme } from '~/hooks/use-theme';
import { uiLanguage, UiLocaleProvider, useUiLanguage } from '~/lib/i18n';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

const subscribe = () => () => {};
const client = () => true;
const server = () => false;

export function PostNotionStory() {
  const urlId = useId();
  const [url, setUrl] = useState('');
  const [context, setContext] =
    useState<NonNullable<NotionEmbedProps['context']>>('preview');
  const [position, setPosition] =
    useState<NonNullable<NotionEmbedProps['sourceLinkPosition']>>('below');
  const [language, setLanguage] = useState<'ko' | 'en' | 'ja'>('ko');
  const [width, setWidth] = useState<'mobile' | 'tablet' | 'wide'>('tablet');
  const [minimumWidth, setMinimumWidth] = useState<'0' | '640' | '720'>('640');
  const mounted = useSyncExternalStore(subscribe, client, server);
  const page = parseNotionUrl(url);
  const block: EmbedBlock | undefined = page
    ? {
        id: 'workshop-notion',
        type: 'embed',
        provider: 'notion',
        url: page.url,
        documentId: page.documentId,
      }
    : undefined;
  return (
    <UiLocaleProvider language={language}>
      <StorySection
        title="Notion 위젯"
        description="웹에 게시한 Notion Site의 공식 페이지 뷰어입니다. 페이지 ID가 포함된 공개 notion.site 주소 또는 공식 Embed this page에서 제공한 iframe의 src URL을 입력하세요. notion.so 원본 링크와 짧은 공개 주소의 자동 확인은 아래 에디터에서 테스트할 수 있습니다. 일반 공유 링크만으로 공개 권한을 가정하지 않습니다. 좁은 카드에서도 기본 문서 폭은 640px이며 가로로 이동해 읽을 수 있습니다. 아래 최소 폭 옵션으로 자동·640px·720px을 비교하세요."
      >
        <StoryControls>
          <label htmlFor={urlId} className="space-y-1 text-xs">
            <span>공개 Notion Site URL</span>
            <Input
              id={urlId}
              value={url}
              placeholder="https://your-site.notion.site/page-id"
              onChange={(event) => setUrl(event.target.value)}
            />
          </label>
          <StorySelectControl<NonNullable<NotionEmbedProps['context']>>
            label="표시 위치"
            value={context}
            onValueChange={setContext}
            options={[
              { label: '피드', value: 'preview' },
              { label: '상세페이지', value: 'detail' },
              { label: '에디터', value: 'editor' },
            ]}
          />
          <StorySelectControl<NonNullable<NotionEmbedProps['sourceLinkPosition']>>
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
          <StorySelectControl<'0' | '640' | '720'>
            label="문서 최소 폭"
            value={minimumWidth}
            onValueChange={setMinimumWidth}
            options={[
              { label: '자동 (제한 없음)', value: '0' },
              { label: '640px (기본)', value: '640' },
              { label: '720px', value: '720' },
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
            {url ? (
              <NotionEmbed
                url={url}
                context={context}
                sourceLinkPosition={position}
                minDocumentWidth={Number(minimumWidth)}
              />
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  본인의 게시된 페이지 URL을 입력하면 실제 문서가 표시됩니다. 문서 권한과
                  내부 테마는 Notion에서 관리합니다.
                </p>
                <Skeleton
                  motion="pulse"
                  className="w-full"
                  style={{ height: context === 'preview' ? 400 : 640 }}
                />
              </div>
            )}
          </div>
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="포스트 본문과 피드"
        description="Notion은 하나의 블록으로 계산되며 복제된 측정 영역에 iframe을 생성하지 않습니다. 피드는 400px, 상세페이지는 640px 공간을 예약하고 ‘크게 보기’는 같은 iframe 높이만 변경합니다."
      >
        <PreviewCanvas>
          {block ? (
            <PostDocumentRenderer
              document={{ version: 1, blocks: [block] }}
              presentation={{ variant: context === 'preview' ? 'feed' : 'article' }}
              clamp={context === 'preview' ? { lines: 4 } : false}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              공개 페이지 URL을 입력하면 포스트 렌더러도 확인할 수 있어요.
            </p>
          )}
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="Notion 블록 편집"
        description="독립된 문단에 링크를 붙여넣고 다음 문단으로 이동하면 위젯으로 전환됩니다. notion.so 원본 링크는 공개된 Notion Site 주소가 확인될 때만 변환됩니다. 링크 수정·일반 링크 전환·실행 취소·저장된 블록 복원을 확인하세요."
      >
        {mounted ? (
          <NotionEditorExample
            key={`${page?.url ?? 'empty'}:${language}`}
            block={block}
          />
        ) : (
          <PreviewCanvas>편집기를 준비하고 있어요.</PreviewCanvas>
        )}
      </StorySection>
    </UiLocaleProvider>
  );
}

function NotionEditorExample({ block }: { block?: EmbedBlock }) {
  const language = uiLanguage(useUiLanguage());
  const [theme] = useTheme();
  const schema = useMemo(() => createPostEditorSchema(language), [language]);
  const initialContent = useMemo(
    () =>
      getInitialEditorBlocks({
        structure: {
          version: 1,
          blocks: [
            ...(block ? [block] : []),
            { id: 'notion-after', type: 'paragraph', content: [] },
          ],
        },
      }),
    [block],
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
    throw new Error('이 예시는 Notion 페이지 링크 편집만 지원합니다.');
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
