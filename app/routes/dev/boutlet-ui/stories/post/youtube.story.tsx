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
import {
  YouTubeEmbed,
  type YouTubeEmbedProps,
} from '~/components/ui/patterns/youtube-embed';
import { Input } from '~/components/ui/primitives/input';
import { useTheme } from '~/hooks/use-theme';
import { uiLanguage, UiLocaleProvider, useUiLanguage } from '~/lib/i18n';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

const video: EmbedBlock = {
  id: 'workshop-youtube',
  type: 'embed',
  provider: 'youtube',
  url: 'https://youtu.be/M7lc1UVf-VE?t=90',
  videoId: 'M7lc1UVf-VE',
  startSeconds: 90,
  title: 'YouTube IFrame Player API',
};
const subscribe = () => () => {};
const client = () => true;
const server = () => false;

export function PostYouTubeStory() {
  const urlId = useId();
  const [url, setUrl] = useState(video.url!);
  const [position, setPosition] =
    useState<NonNullable<YouTubeEmbedProps['sourceLinkPosition']>>('below');
  const [language, setLanguage] = useState<'ko' | 'en' | 'ja'>('ko');
  const [width, setWidth] = useState<'mobile' | 'tablet' | 'wide'>('tablet');
  const mounted = useSyncExternalStore(subscribe, client, server);
  return (
    <>
      <StorySection
        title="YouTube 위젯"
        description="공식 플레이어, 시작 시간, 원문 링크 위치와 화면 크기를 확인합니다. 아래 편집기는 저장된 embed를 복원하며 독립 문단에 입력한 YouTube 링크를 위젯으로 전환합니다."
      >
        <StoryControls>
          <label htmlFor={urlId} className="space-y-1 text-xs">
            <span>영상 URL</span>
            <Input
              id={urlId}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
          </label>
          <StorySelectControl<NonNullable<YouTubeEmbedProps['sourceLinkPosition']>>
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
          <UiLocaleProvider language={language}>
            <div
              className="mx-auto w-full"
              style={{
                maxWidth: width === 'mobile' ? 320 : width === 'tablet' ? 640 : 960,
              }}
            >
              <YouTubeEmbed url={url} sourceLinkPosition={position} />
            </div>
          </UiLocaleProvider>
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="기존 링크 프리뷰 호환"
        description="기존 YouTube linkPreview 문서도 같은 위젯으로 표시됩니다."
      >
        <PreviewCanvas>
          <PostLinkPreviewBlock
            block={{
              id: 'legacy-youtube-preview',
              type: 'linkPreview',
              url: video.url!,
              title: video.title,
            }}
          />
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="YouTube 블록 편집"
        description="링크 수정, 일반 링크 전환, 실행 취소와 URL 자동 감지를 확인하세요. 아래에 URL만 입력한 후 다음 문단으로 이동하면 위젯으로 바뀝니다."
      >
        {mounted ? (
          <YouTubeEditorExample />
        ) : (
          <PreviewCanvas>편집기를 준비하고 있어요.</PreviewCanvas>
        )}
      </StorySection>
    </>
  );
}

function YouTubeEditorExample() {
  const language = uiLanguage(useUiLanguage());
  const [theme] = useTheme();
  const schema = useMemo(() => createPostEditorSchema(language), [language]);
  const initialContent = useMemo(
    () =>
      getInitialEditorBlocks({
        structure: {
          version: 1,
          blocks: [video, { id: 'youtube-after', type: 'paragraph', content: [] }],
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
    throw new Error('이 예시는 영상 링크 편집만 지원합니다.');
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
