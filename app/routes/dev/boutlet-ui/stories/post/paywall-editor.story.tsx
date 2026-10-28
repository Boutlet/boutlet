import { en, ja, ko } from '@boutlet/blocknote-core/locales';
import { useCreateBlockNote } from '@boutlet/blocknote-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import {
  filesFromEditorTransfer,
  PostEditorFileDropExtension,
} from '~/components/domain/post/editor/media/post-editor-file-insertion';
import {
  type PostEditorMedia,
  PostEditorMediaContext,
} from '~/components/domain/post/editor/media/post-editor-media-context';
import { usePostEditorMedia } from '~/components/domain/post/editor/media/use-post-editor-media';
import type { PaywallDocumentErrorCode } from '~/components/domain/post/editor/paywall/paywall-document';
import { PostEditorPaywallGuardExtension } from '~/components/domain/post/editor/paywall/paywall-guard';
import {
  createPostEditorSchema,
  type PartialPostEditorBlock,
  type PostEditorInstance,
} from '~/components/domain/post/editor/schema/post-editor-schema';
import { BoutletEditorView } from '~/components/domain/post/editor/ui/boutlet-editor-view';
import { Button } from '~/components/ui/primitives/button';
import { useTheme } from '~/hooks/use-theme';
import { uiLanguage, useUiLanguage } from '~/lib/i18n';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type PaywallExampleMode = 'draft' | 'published';
const PAID_PARAGRAPH_ID = 'workshop-paywall-paragraph';
const LOCAL_NOTICE =
  '로컬 회귀 확인용 예시입니다. 서버 저장·자동 저장·파일 업로드를 실행하지 않습니다.';
const UPLOAD_NOTICE = '이 예시에서는 파일을 업로드하지 않습니다.';
const subscribeToHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

/** Match the production editor while keeping its browser APIs out of SSR. */
export function PostPaywallEditorStory() {
  const mounted = useSyncExternalStore(
    subscribeToHydration,
    clientSnapshot,
    serverSnapshot,
  );
  const [mode, setMode] = useState<PaywallExampleMode>('draft');
  const [revision, setRevision] = useState(0);

  return (
    <StorySection
      title="유료 구간 편집기"
      description="유료 문단 끝에서 Enter를 두 번 누른 뒤 계속 입력하세요. 빈 문단과 새 본문이 유료 구간 안에 남는지, 유료 문단 수·빈 문단 수와 현재 JSON으로 확인할 수 있습니다. 초안과 게시된 글의 경계 보호를 같은 편집기에서 확인합니다. 결제 설정과 미리보기는 연결하지 않습니다."
    >
      <p className="mb-3 text-xs leading-5 text-muted-foreground">{LOCAL_NOTICE}</p>
      <StoryControls className="d:grid-cols-2 x:grid-cols-2">
        <StorySelectControl<PaywallExampleMode>
          label="경계 보호 상태"
          value={mode}
          onValueChange={setMode}
          options={[
            { label: '초안', value: 'draft' },
            { label: '게시된 글', value: 'published' },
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
        <PaywallEditorExample
          key={`${mode}:${revision}`}
          published={mode === 'published'}
        />
      ) : (
        <PreviewCanvas>
          <p className="text-sm text-muted-foreground">편집기를 준비하고 있어요.</p>
        </PreviewCanvas>
      )}
    </StorySection>
  );
}

function PaywallEditorExample({ published }: { published: boolean }) {
  const [theme] = useTheme();
  const language = uiLanguage(useUiLanguage());
  const schema = useMemo(() => createPostEditorSchema(language), [language]);
  const [blockedErrors, setBlockedErrors] = useState<PaywallDocumentErrorCode[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const refuseUpload = useCallback(async () => {
    setNotice(UPLOAD_NOTICE);
    throw new Error(UPLOAD_NOTICE);
  }, []);
  const editorRef = useRef<PostEditorInstance | null>(null);
  const getEditor = useCallback(() => editorRef.current, []);
  // Production media operations remain local: every network entry point is overridden.
  const editorMedia = usePostEditorMedia({
    getEditor,
    viewerId: 'workshop-only',
    upload: refuseUpload,
    fetchFiles: async () => ({}),
  });
  const media: PostEditorMedia = {
    ...editorMedia,
    uploadFile: refuseUpload,
    insertFiles: refuseUpload,
    appendFiles: refuseUpload,
    retryUpload: async () => setNotice(UPLOAD_NOTICE),
    refreshFile: async () => {},
  };
  const initialContent = useMemo<PartialPostEditorBlock[]>(
    () => [
      {
        id: 'workshop-paywall-intro',
        type: 'paragraph',
        content: 'Public introduction (outside the paid section).',
      },
      {
        id: 'workshop-paywall-group',
        type: 'paywall',
        props: {
          key: 'pw_workshop',
          title: 'Local paid section',
          description: 'Paragraph editing regression fixture',
          optionsJson: JSON.stringify([
            {
              id: 'pwo_workshop',
              optionLabel: '',
              network: 'GIWA_SEPOLIA',
              token: 'T_USDC',
              price: '0.50',
              payTo: '0xabc',
              settlementMethod: 'x402',
              isDefault: 'true',
            },
          ]),
          thumbnailJson: '',
        },
        children: [
          {
            id: PAID_PARAGRAPH_ID,
            type: 'paragraph',
            content: 'Paid paragraph: press Enter twice at the end, then keep writing.',
          },
        ],
      },
      {
        id: 'workshop-paywall-outro',
        type: 'paragraph',
        content: 'Public conclusion (outside the paid section).',
      },
    ],
    [],
  );
  const editor = useCreateBlockNote(
    {
      schema,
      dictionary: language === 'en' ? en : language === 'ja' ? ja : ko,
      initialContent,
      // Omit uploadFile so BlockNote cannot offer a real upload action.
      pasteHandler: ({ event, defaultPasteHandler }) => {
        if (!filesFromEditorTransfer(event.clipboardData).length)
          return defaultPasteHandler();
        setNotice(UPLOAD_NOTICE);
        return true;
      },
      extensions: [
        PostEditorPaywallGuardExtension({
          published,
          enabled: true,
          onBlocked: (code) => setBlockedErrors((errors) => [...errors, code]),
        }),
        PostEditorFileDropExtension({
          insertFiles: refuseUpload,
          onError: () => setNotice(UPLOAD_NOTICE),
        }),
      ],
    },
    [schema, language],
  );
  const [document, setDocument] = useState(editor.document);
  const bindEditor = editorMedia.bindEditor;
  useEffect(() => {
    editorRef.current = editor;
    const unbind = bindEditor(editor);
    return () => {
      unbind();
      editorRef.current = null;
    };
  }, [bindEditor, editor]);
  const paywall = document.find((block) => block.type === 'paywall');
  const paragraphs =
    paywall?.children.filter((block) => block.type === 'paragraph') ?? [];
  const blankParagraphCount = paragraphs.filter(
    (block) => block.content.length === 0,
  ).length;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Button
          size="sm"
          appearance="outline"
          tone="neutral"
          disabled={!editor.getBlock(PAID_PARAGRAPH_ID)}
          onClick={() => {
            editor.setTextCursorPosition(PAID_PARAGRAPH_ID, 'end');
            editor.focus();
          }}
        >
          유료 문단 끝으로
        </Button>
        <p
          className="text-xs text-muted-foreground"
          role="status"
          data-paywall-story-status
        >
          유료 문단 {paragraphs.length}개 · 빈 문단 {blankParagraphCount}개 · 경계 보호
          차단 <span data-paywall-story-blocked-count>{blockedErrors.length}</span>회
        </p>
      </div>
      {(notice || blockedErrors.length > 0) && (
        <p className="mb-3 text-xs leading-5 text-muted-foreground" role="status">
          {notice ?? `마지막 경계 보호 오류: ${blockedErrors.at(-1)}`}
        </p>
      )}
      <PreviewCanvas className="p-3 t:p-6">
        <PostEditorMediaContext.Provider value={media}>
          <BoutletEditorView
            editor={editor}
            theme={theme ?? 'light'}
            editable
            onChange={() => setDocument(editor.document)}
            className="mx-auto max-w-3xl"
          />
        </PostEditorMediaContext.Provider>
      </PreviewCanvas>
      <details className="mt-4 rounded-xl border border-border bg-surface px-4 py-3">
        <summary className="cursor-pointer text-xs font-medium">현재 편집기 JSON</summary>
        <p className="mt-2 text-xs text-muted-foreground">{LOCAL_NOTICE}</p>
        <pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-muted p-3 text-[11px] leading-5">
          {JSON.stringify(document, null, 2)}
        </pre>
      </details>
    </>
  );
}
