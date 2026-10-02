import { en, ja, ko } from '@boutlet/blocknote-core/locales';
import { useCreateBlockNote } from '@boutlet/blocknote-react';
import { ImagesIcon, LayoutListIcon, PlusIcon, Redo2Icon, Undo2Icon } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { IMAGE_CAROUSEL_MAX_ITEMS } from '~/common/types/post-blocks-v1.types';
import {
  parseCarouselItems,
  serializeCarouselItems,
} from '~/components/domain/post/editor/media/image-carousel-editor-utils';
import {
  filesFromEditorTransfer,
  PostEditorFileDropExtension,
} from '~/components/domain/post/editor/media/post-editor-file-insertion';
import {
  type PostEditorMedia,
  PostEditorMediaContext,
} from '~/components/domain/post/editor/media/post-editor-media-context';
import { usePostEditorMedia } from '~/components/domain/post/editor/media/use-post-editor-media';
import {
  createPostEditorSchema,
  type PartialPostEditorBlock,
  type PostEditorInstance,
} from '~/components/domain/post/editor/schema/post-editor-schema';
import { BoutletEditorView } from '~/components/domain/post/editor/ui/boutlet-editor-view';
import { EditorGalleryButton } from '~/components/domain/post/editor/ui/editor-gallery-button';
import { EditorHeadingMenu } from '~/components/domain/post/editor/ui/editor-heading-menu';
import { Button } from '~/components/ui/primitives/button';
import { useTheme } from '~/hooks/use-theme';
import { uiLanguage, useUiLanguage } from '~/lib/i18n';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';
import { makeImageCarouselFixture } from './image-carousel-fixtures';

type EditorExample = 'ready' | 'mixed' | 'single' | 'limit' | 'empty';
const UPLOAD_NOTICE =
  '이 예시는 준비된 사진만 편집합니다. 파일 선택·붙여넣기·드롭으로 실제 업로드를 실행하지 않습니다.';

const subscribeToHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

/** Keep BlockNote and its browser DOM APIs out of the workshop's server render. */
export function PostImageCarouselEditorStory() {
  const mounted = useSyncExternalStore(
    subscribeToHydration,
    clientSnapshot,
    serverSnapshot,
  );
  const [example, setExample] = useState<EditorExample>('ready');
  const [revision, setRevision] = useState(0);

  return (
    <StorySection
      title="이미지 슬라이드 편집기"
      description="실제 포스트 편집기의 BlockNote 스키마와 미디어 컨트롤입니다. 상단의 사진 추가·일반 이미지 전환, 마지막 사진 오른쪽의 추가 아이콘, 빈 갤러리 중앙의 사진 추가 버튼, 하단 가운데의 현재 사진 안내·순서 이동·삭제를 확인하세요. 갤러리 툴바 버튼으로 새 슬라이드 블록도 추가할 수 있습니다. 하단의 순서 이동·삭제 버튼은 아이콘과 텍스트를 함께 표시합니다. 캡션 입력과 페이지 점 표시는 제공하지 않으며, 서버 저장과 업로드는 실행하지 않습니다."
    >
      <StoryControls className="d:grid-cols-3 x:grid-cols-3">
        <StorySelectControl<EditorExample>
          label="초기 사진 상태"
          value={example}
          onValueChange={setExample}
          options={[
            { label: '빈 갤러리', value: 'empty' },
            { label: '정상 사진 4장', value: 'ready' },
            { label: '정상·차단·누락 혼합', value: 'mixed' },
            { label: '사진 1장', value: 'single' },
            { label: `최대 ${IMAGE_CAROUSEL_MAX_ITEMS}장`, value: 'limit' },
          ]}
        />
        <Button
          appearance="outline"
          tone="neutral"
          onClick={() => setRevision((value) => value + 1)}
        >
          처음 상태로
        </Button>
      </StoryControls>
      {mounted ? (
        <ImageCarouselEditorExample key={`${example}:${revision}`} example={example} />
      ) : (
        <PreviewCanvas>
          <p className="text-sm text-muted-foreground">편집기를 준비하고 있어요.</p>
        </PreviewCanvas>
      )}
    </StorySection>
  );
}

function ImageCarouselEditorExample({ example }: { example: EditorExample }) {
  const [theme] = useTheme();
  const language = uiLanguage(useUiLanguage());
  const schema = useMemo(() => createPostEditorSchema(language), [language]);
  const fixture = useMemo(
    () =>
      makeImageCarouselFixture({
        id: 'workshop-editor-carousel',
        count:
          example === 'single' ? 1 : example === 'limit' ? IMAGE_CAROUSEL_MAX_ITEMS : 4,
        captions: true,
        resourceState: example === 'mixed' ? 'mixed' : 'ready',
        aspect: 'mixed',
      }),
    [example],
  );
  const initialContent = useMemo<PartialPostEditorBlock[]>(
    () => [
      {
        id: 'workshop-editor-intro',
        type: 'paragraph',
        content:
          '사진은 상단 버튼 또는 마지막 사진 오른쪽의 추가 아이콘으로 첨부할 수 있습니다. 일반 이미지 전환은 상단에 있고, 하단 가운데의 아이콘·텍스트 버튼으로 현재 사진의 순서를 바꾸거나 삭제할 수 있습니다.',
      },
      {
        id: fixture.block.id,
        type: 'imageCarousel',
        props: {
          itemsJson: serializeCarouselItems(
            example === 'empty' ? [] : fixture.block.items,
          ),
          align: 'stretch',
        },
      },
      {
        id: 'workshop-editor-outro',
        type: 'paragraph',
        content:
          '일반 이미지로 전환한 뒤 다시 슬라이드로 묶어도 사진과 기존 캡션 데이터는 유지됩니다.',
      },
    ],
    [fixture, example],
  );
  const editorRef = useRef<PostEditorInstance | null>(null);
  const getEditor = useCallback(() => editorRef.current, []);
  // Reuse production document operations; override every resource/network entry point below.
  const editorMedia = usePostEditorMedia({
    getEditor,
    viewerId: 'workshop-only',
    initialFilesById: fixture.filesById,
  });
  const [notice, setNotice] = useState<string | null>(null);
  const refuseUpload = useCallback(async () => {
    setNotice(UPLOAD_NOTICE);
    throw new Error(UPLOAD_NOTICE);
  }, []);
  const media: PostEditorMedia = {
    ...editorMedia,
    uploadFile: refuseUpload,
    insertFiles: refuseUpload,
    appendFiles: refuseUpload,
    retryUpload: async () => setNotice(UPLOAD_NOTICE),
    refreshFile: async () => {},
  };
  const editor = useCreateBlockNote(
    {
      schema,
      dictionary: language === 'en' ? en : language === 'ja' ? ja : ko,
      initialContent,
      // Omitting uploadFile disables the ordinary image/video file panel.
      pasteHandler: ({ event, defaultPasteHandler }) => {
        if (!filesFromEditorTransfer(event.clipboardData).length)
          return defaultPasteHandler();
        setNotice(UPLOAD_NOTICE);
        return true;
      },
      extensions: [
        PostEditorFileDropExtension({
          insertFiles: refuseUpload,
          onError: () => setNotice(UPLOAD_NOTICE),
        }),
      ],
    },
    [schema, language],
  );
  const [document, setDocument] = useState(editor.document);
  const [editable, setEditable] = useState(true);
  const bindEditor = editorMedia.bindEditor;
  useEffect(() => {
    editorRef.current = editor;
    const unbind = bindEditor(editor);
    return () => {
      unbind();
      editorRef.current = null;
    };
  }, [bindEditor, editor]);
  const carousel = document.find((block) => block.type === 'imageCarousel');
  const image = document.find((block) => block.type === 'image');
  const itemCount = carousel ? parseCarouselItems(carousel.props.itemsJson).length : 0;
  const act = (action: () => void) => {
    try {
      action();
      setNotice(null);
      editor.focus();
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : '이 작업을 완료하지 못했어요.');
    }
  };
  const addFixturePhoto = () => {
    if (!carousel || itemCount >= IMAGE_CAROUSEL_MAX_ITEMS) return;
    const template = fixture.block.items[itemCount % fixture.block.items.length];
    editor.updateBlock(carousel.id, {
      props: {
        itemsJson: serializeCarouselItems([
          ...parseCarouselItems(carousel.props.itemsJson),
          { ...template, id: crypto.randomUUID() },
        ]),
      },
    });
  };

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <EditorHeadingMenu editor={editor} disabled={!editable} />
        <EditorGalleryButton editor={editor} disabled={!editable} />
        <Button
          size="sm"
          appearance="outline"
          tone="neutral"
          disabled={!editable || !carousel}
          onClick={() => act(() => carousel && media.separateImages(carousel.id))}
        >
          <LayoutListIcon className="size-4" />
          일반 이미지로
        </Button>
        <Button
          size="sm"
          appearance="outline"
          tone="neutral"
          disabled={!editable || !image}
          onClick={() => act(() => image && media.convertToCarousel(image.id))}
        >
          <ImagesIcon className="size-4" />
          슬라이드로 묶기
        </Button>
        <Button
          size="sm"
          appearance="outline"
          tone="neutral"
          disabled={!editable || !carousel || itemCount >= IMAGE_CAROUSEL_MAX_ITEMS}
          onClick={() => act(addFixturePhoto)}
        >
          <PlusIcon className="size-4" />
          예시 사진 추가
        </Button>
        <Button
          size="sm"
          appearance="ghost"
          tone="neutral"
          disabled={!editable}
          onClick={() =>
            act(() => {
              editor.undo();
            })
          }
        >
          <Undo2Icon className="size-4" />
          실행 취소
        </Button>
        <Button
          size="sm"
          appearance="ghost"
          tone="neutral"
          disabled={!editable}
          onClick={() =>
            act(() => {
              editor.redo();
            })
          }
        >
          <Redo2Icon className="size-4" />
          다시 실행
        </Button>
        <Button
          size="sm"
          appearance={editable ? 'ghost' : 'soft'}
          tone="neutral"
          className="ml-auto"
          onClick={() => setEditable((value) => !value)}
        >
          {editable ? '읽기 전용으로' : '편집 모드로'}
        </Button>
      </div>
      <p className="mb-3 text-xs leading-5 text-muted-foreground" role="status">
        {notice ?? UPLOAD_NOTICE}
      </p>
      <PreviewCanvas className="p-3 t:p-6">
        <PostEditorMediaContext.Provider value={media}>
          <BoutletEditorView
            editor={editor}
            theme={theme ?? 'light'}
            editable={editable}
            onChange={() => setDocument(editor.document)}
            className="mx-auto max-w-3xl"
          />
        </PostEditorMediaContext.Provider>
      </PreviewCanvas>
      <details className="mt-4 rounded-xl border border-border bg-surface px-4 py-3">
        <summary className="cursor-pointer text-xs font-medium">현재 편집기 JSON</summary>
        <p className="mt-2 text-xs text-muted-foreground">
          슬라이드 순서는 itemsJson에 저장됩니다. 기존 캡션 데이터는 화면에 표시하지 않고
          유지됩니다. 이 예시의 fileId는 로컬 fixture 식별자입니다.
        </p>
        <pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-muted p-3 text-[11px] leading-5">
          {JSON.stringify(document, null, 2)}
        </pre>
      </details>
    </>
  );
}
