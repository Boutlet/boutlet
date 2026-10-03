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
import { parseGoogleWorkspaceUrl } from '~/common/utils/google-workspace-url';
import { usePostEditorLinkPreviews } from '~/components/domain/post/editor/blocks/use-post-editor-link-previews';
import { PostEditorMediaContext } from '~/components/domain/post/editor/media/post-editor-media-context';
import { usePostEditorMedia } from '~/components/domain/post/editor/media/use-post-editor-media';
import { createPostEditorSchema } from '~/components/domain/post/editor/schema/post-editor-schema';
import { getInitialEditorBlocks } from '~/components/domain/post/editor/serialization/initial-editor-blocks';
import { BoutletEditorView } from '~/components/domain/post/editor/ui/boutlet-editor-view';
import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import {
  GoogleWorkspaceEmbed,
  type GoogleWorkspaceEmbedProps,
} from '~/components/ui/patterns/google-workspace-embed';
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

const services = {
  docs: { label: 'Docs', template: 'https://docs.google.com/document/d/…/edit' },
  sheets: {
    label: 'Sheets',
    template: 'https://docs.google.com/spreadsheets/d/…/edit?gid=0&range=A1:B10',
  },
  slides: { label: 'Slides', template: 'https://docs.google.com/presentation/d/e/…/pub' },
  forms: { label: 'Forms', template: 'https://docs.google.com/forms/d/e/…/viewform' },
  chart: {
    label: 'Sheets Chart',
    template:
      'https://docs.google.com/spreadsheets/d/e/…/pubchart?oid=…&format=interactive',
  },
  calendar: {
    label: 'Calendar',
    template: 'https://calendar.google.com/calendar/embed?src=…&ctz=Asia%2FSeoul',
  },
  drive: {
    label: 'Drive',
    template: 'https://drive.google.com/file/d/…/view?resourcekey=…',
  },
};
const subscribe = () => () => {};
const client = () => true;
const server = () => false;

export function PostGoogleWorkspaceStory() {
  const urlId = useId();
  const [url, setUrl] = useState('');
  const [service, setService] = useState<keyof typeof services>('docs');
  const [context, setContext] =
    useState<NonNullable<GoogleWorkspaceEmbedProps['context']>>('preview');
  const [position, setPosition] =
    useState<NonNullable<GoogleWorkspaceEmbedProps['sourceLinkPosition']>>('below');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '4:3'>('16:9');
  const [language, setLanguage] = useState<'ko' | 'en' | 'ja'>('ko');
  const [width, setWidth] = useState<'mobile' | 'tablet' | 'wide'>('tablet');
  const mounted = useSyncExternalStore(subscribe, client, server);
  const resource = parseGoogleWorkspaceUrl(url);
  const block: EmbedBlock | undefined = resource
    ? {
        id: 'workshop-google-workspace',
        type: 'embed',
        provider: 'google-workspace',
        url: resource.url,
        workspaceService: resource.service,
        workspaceKind: resource.kind,
        workspaceAspectRatio:
          resource.service === 'slides' || resource.kind === 'chart'
            ? aspectRatio
            : undefined,
      }
    : undefined;
  return (
    <UiLocaleProvider language={language}>
      <StorySection
        title="Google Workspace 위젯"
        description="Docs·Sheets·Slides·Forms·개별 차트·Calendar·Drive의 공식 뷰어를 확인합니다. 본인의 공개 문서 URL을 입력하세요. Docs·Sheets는 공유 링크와 ‘웹에 게시’ 링크를 지원하며, 공유 문서는 읽기 전용 preview로 표시됩니다. 방문자가 볼 수 있도록 문서 공유 권한을 설정해주세요. Slides·개별 차트는 ‘웹에 게시’ 링크가 필요합니다. 아래 서비스 선택은 URL 입력 예시이며, 실제 서비스는 URL로 판별합니다."
      >
        <StoryControls>
          <StorySelectControl<keyof typeof services>
            label="서비스 입력 예시"
            value={service}
            onValueChange={setService}
            options={Object.entries(services).map(([value, item]) => ({
              label: item.label,
              value: value as keyof typeof services,
            }))}
          />
          <label htmlFor={urlId} className="space-y-1 text-xs">
            <span>공유·게시·뷰어 URL</span>
            <Input
              id={urlId}
              value={url}
              placeholder={services[service].template}
              onChange={(event) => setUrl(event.target.value)}
            />
          </label>
          <StorySelectControl<NonNullable<GoogleWorkspaceEmbedProps['context']>>
            label="표시 위치"
            value={context}
            onValueChange={setContext}
            options={[
              { label: '피드', value: 'preview' },
              { label: '상세페이지', value: 'detail' },
              { label: '에디터', value: 'editor' },
            ]}
          />
          <StorySelectControl<
            NonNullable<GoogleWorkspaceEmbedProps['sourceLinkPosition']>
          >
            label="원문 링크"
            value={position}
            onValueChange={setPosition}
            options={[
              { label: '아래', value: 'below' },
              { label: '위', value: 'above' },
              { label: '숨김', value: 'hidden' },
            ]}
          />
          <StorySelectControl<'16:9' | '4:3'>
            label="Slides·차트 비율"
            value={aspectRatio}
            onValueChange={setAspectRatio}
            options={[
              { label: '16:9', value: '16:9' },
              { label: '4:3', value: '4:3' },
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
            {url ? (
              <GoogleWorkspaceEmbed
                url={url}
                context={context}
                sourceLinkPosition={position}
                aspectRatio={aspectRatio}
              />
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  공개한 문서 URL을 입력하면 실제 위젯을 확인할 수 있어요. 문서의 권한과
                  내부 테마는 Google에서 관리합니다.
                </p>
                <Skeleton
                  motion="pulse"
                  className="w-full"
                  style={
                    service === 'slides' || service === 'chart'
                      ? { aspectRatio: aspectRatio === '4:3' ? '4 / 3' : '16 / 9' }
                      : { height: context === 'preview' ? 400 : 640 }
                  }
                />
              </div>
            )}
          </div>
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="포스트 본문과 피드"
        description="독립된 위젯은 하나의 블록으로 계산됩니다. Docs·Sheets는 고정 높이에서 내부 스크롤로 읽고, Forms·Calendar는 피드에서 버튼으로 조작을 시작합니다. 500px보다 좁은 Calendar 영역은 원본 열기로 표시합니다."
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
              위에서 URL을 입력하면 포스트 렌더러도 함께 확인할 수 있어요.
            </p>
          )}
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="Google Workspace 블록 편집"
        description="독립된 문단에 URL을 붙여넣고 다음 문단으로 이동하면 위젯으로 전환됩니다. 링크 수정·일반 링크 전환·Slides와 차트 비율·저장된 블록 복원을 확인하세요. 실제 파일 업로드는 이 스토리에서 실행하지 않습니다."
      >
        {mounted ? (
          <WorkspaceEditorExample
            key={`${resource?.url ?? 'empty'}:${language}:${aspectRatio}`}
            block={block}
          />
        ) : (
          <PreviewCanvas>편집기를 준비하고 있어요.</PreviewCanvas>
        )}
      </StorySection>
    </UiLocaleProvider>
  );
}

function WorkspaceEditorExample({ block }: { block?: EmbedBlock }) {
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
            { id: 'workspace-after', type: 'paragraph', content: [] },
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
    throw new Error('이 예시는 Google 문서 링크 편집만 지원합니다.');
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
