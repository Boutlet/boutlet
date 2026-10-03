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
import { PostEmbedBlock } from '~/components/domain/post/renderer/components/post-embed-block';
import { PostLinkPreviewBlock } from '~/components/domain/post/renderer/components/post-link-preview-block';
import { XPostEmbed } from '~/components/ui/patterns/x-post-embed/x-post-embed';
import { Input } from '~/components/ui/primitives/input';
import { useTheme } from '~/hooks/use-theme';
import { uiLanguage, UiLocaleProvider, useUiLanguage } from '~/lib/i18n';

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
