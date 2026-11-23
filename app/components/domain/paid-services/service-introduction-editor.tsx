import { en, ja, ko } from '@boutlet/blocknote-core/locales';
import { useCreateBlockNote } from '@boutlet/blocknote-react';
import { ImagePlus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { insertPostEditorBlockFromPaste } from '~/components/domain/post/editor/blocks/post-editor-paste';
import { usePostEditorLinkPreviews } from '~/components/domain/post/editor/blocks/use-post-editor-link-previews';
import { usePostEditorMentions } from '~/components/domain/post/editor/blocks/use-post-editor-mentions';
import {
  filesFromEditorTransfer,
  PostEditorFileDropExtension,
} from '~/components/domain/post/editor/media/post-editor-file-insertion';
import { PostEditorMediaContext } from '~/components/domain/post/editor/media/post-editor-media-context';
import { usePostEditorMedia } from '~/components/domain/post/editor/media/use-post-editor-media';
import {
  createPostEditorSchema,
  type PartialPostEditorBlock,
  type PostEditorInstance,
} from '~/components/domain/post/editor/schema/post-editor-schema';
import { getInitialEditorBlocks } from '~/components/domain/post/editor/serialization/initial-editor-blocks';
import { BoutletEditorView } from '~/components/domain/post/editor/ui/boutlet-editor-view';
import { EditorGalleryButton } from '~/components/domain/post/editor/ui/editor-gallery-button';
import { EditorHeadingMenu } from '~/components/domain/post/editor/ui/editor-heading-menu';
import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import type {
  RenderFile,
  RenderFilesById,
} from '~/components/domain/post/renderer/types/post-renderer.types';
import { Button } from '~/components/ui/primitives/button';
import { useTheme } from '~/hooks/use-theme';
import {
  POST_MEDIA_ACCEPT,
  uploadPostMedia,
} from '~/lib/api/compose-media/post-media-upload.api';
import { useUiTranslation } from '~/lib/i18n';
import { serviceRequest } from '~/lib/paid-services/client';
import { registrationCopy } from '~/lib/paid-services/registration-copy';
import {
  type IntroductionBlocks,
  introductionIssue,
  introductionTooLarge,
} from '~/lib/paid-services/registration-introduction';
import type { ServiceDto, ServiceLocale } from '~/lib/paid-services/types';

type IntroductionEditorProps = {
  locale: ServiceLocale;
  viewerId: string;
  sourceLocale: ServiceLocale;
  source?: ServiceDto['introduction'];
  value: IntroductionBlocks | null;
  filesById: RenderFilesById;
  disabled: boolean;
  onChange: (value: IntroductionBlocks | null) => void;
  onUpload: (file: RenderFile) => void;
  onPendingChange: (pending: boolean) => void;
};

export default function ServiceIntroductionEditor(props: IntroductionEditorProps) {
  const [initial] = useState(() => {
    try {
      return {
        blocks:
          props.value ??
          getInitialEditorBlocks({
            structure: props.source?.structure,
            filesById: props.filesById,
            linkPreviewsById: props.source?.assets?.linkPreviewsById,
          }),
      };
    } catch (error) {
      return {
        error:
          error instanceof Error
            ? error.message
            : registrationCopy(props.locale).invalidIntroduction,
      };
    }
  });
  if (initial.error)
    return (
      <p role="alert" className="text-sm text-danger-text">
        {initial.error}
      </p>
    );
  return <EditableIntroduction {...props} initial={initial.blocks} />;
}

function EditableIntroduction({
  locale,
  sourceLocale,
  source,
  viewerId,
  filesById,
  value,
  initial,
  disabled,
  onChange,
  onUpload,
  onPendingChange,
}: IntroductionEditorProps & { initial: PartialPostEditorBlock[] }) {
  const c = registrationCopy(locale);
  const ui = useUiTranslation();
  const [theme] = useTheme();
  const [preview, setPreview] = useState<ServiceDto['introduction']>(null);
  const [previewPending, setPreviewPending] = useState(false);
  const request = useRef<AbortController>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function togglePreview() {
    if (preview) {
      setPreview(null);
      return;
    }
    if (request.current) return;
    setError('');
    if (value === null && source) {
      setPreview(source);
      return;
    }
    const blocks = editor.document;
    const issue = introductionIssue(blocks, false, locale);
    if (issue) {
      setError(issue);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setPreviewPending(true);
    try {
      const response = await serviceRequest<{ introduction: ServiceDto['introduction'] }>(
        'seller/service-introduction-preview',
        {
          body: { introduction: blocks, sourceLocale },
          signal: controller.signal,
        },
      );
      if (response.introduction && !controller.signal.aborted)
        setPreview(response.introduction);
    } catch {
      if (!controller.signal.aborted) setError(c.invalidIntroduction);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPreviewPending(false);
    }
  }
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const editorRef = useRef<PostEditorInstance | null>(null);
  const getEditor = useCallback(() => editorRef.current, []);
  const media = usePostEditorMedia({
    viewerId,
    getEditor,
    initialFilesById: filesById,
    onUploadStateChange: onPendingChange,
    upload: async (options) => {
      const uploaded = await uploadPostMedia(options);
      options.assertCurrent?.();
      onUpload({
        id: uploaded.fileId,
        publicUrl: uploaded.url,
        mimeType: options.file.type,
        renderCache: null,
        nsfwStatus: 'PENDING',
      });
      return uploaded;
    },
  });
  const schema = useMemo(
    () => createPostEditorSchema(locale, 'service-introduction'),
    [locale],
  );
  const reportIssue = (cause: unknown) =>
    setError(cause instanceof Error ? cause.message : c.invalidIntroduction);
  const editor = useCreateBlockNote(
    {
      schema,
      dictionary: { en, ja, ko }[locale],
      initialContent: value ?? initial,
      uploadFile: media.uploadFile,
      pasteHandler: ({ event, defaultPasteHandler }) => {
        const transfer = event.clipboardData;
        const markup =
          transfer?.getData('blocknote/html') || transfer?.getData('text/html');
        if (
          markup &&
          /data-content-type=["'](?:cryptoTicker|paidService|paywall)["']/i.test(markup)
        ) {
          setError(c.blockedWidget);
          return true;
        }
        const files = filesFromEditorTransfer(transfer);
        if (files.length) {
          void media.insertFiles(files).catch(reportIssue);
          return true;
        }
        const current = editorRef.current;
        if (
          current &&
          insertPostEditorBlockFromPaste(current, transfer?.getData('text/plain') ?? '')
        )
          return true;
        return defaultPasteHandler();
      },
      extensions: [
        PostEditorFileDropExtension({
          insertFiles: media.insertFiles,
          onError: reportIssue,
        }),
      ],
    },
    [schema],
  );
  // BlockNote emits change events on mount, focus and preview toggles too. An
  // untouched version must keep its original document, block IDs and translations.
  const [inheritedDocument] = useState(() =>
    value === null && source ? JSON.stringify(editor.document) : null,
  );
  const bind = media.bindEditor;
  useEffect(() => {
    editorRef.current = editor;
    const unbind = bind(editor);
    return () => {
      unbind();
      editorRef.current = null;
    };
  }, [bind, editor]);
  const getMentionItems = usePostEditorMentions(editor);
  usePostEditorLinkPreviews(editor, !disabled && !preview);
  return (
    <section className="grid min-w-0 gap-4 rounded-2xl border border-border-subtle bg-surface p-4 t:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{c.introduction}</h2>
        <Button
          type="button"
          size="sm"
          appearance="outline"
          tone="neutral"
          aria-pressed={!!preview}
          loading={previewPending}
          disabled={media.isProcessing || disabled || previewPending}
          onClick={() => void togglePreview()}
        >
          {preview ? c.editIntroduction : c.previewIntroduction}
        </Button>
      </div>
      {!preview && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle pb-3">
          <EditorHeadingMenu
            editor={editor}
            disabled={disabled || media.isProcessing || previewPending}
          />
          <EditorGalleryButton
            editor={editor}
            disabled={disabled || media.isProcessing || previewPending}
          />
          <input
            ref={input}
            type="file"
            accept={POST_MEDIA_ACCEPT}
            multiple
            hidden
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = '';
              if (files.length) void media.insertFiles(files).catch(reportIssue);
            }}
          />
          <Button
            type="button"
            size="sm"
            appearance="ghost"
            tone="neutral"
            disabled={disabled || media.isProcessing || previewPending}
            onClick={() => input.current?.click()}
          >
            <ImagePlus aria-hidden="true" className="size-4" /> {ui('editor.image_981f8')}{' '}
            · {ui('editor.video_e9d6e')}
          </Button>
        </div>
      )}
      {preview && (
        <PostDocumentRenderer
          document={preview.structure}
          assets={preview.assets}
          presentation={{ variant: 'article' }}
        />
      )}
      <div hidden={!!preview}>
        <PostEditorMediaContext.Provider value={media}>
          <BoutletEditorView
            editor={editor}
            theme={theme ?? 'light'}
            editable={!disabled && !preview && !previewPending}
            onChange={() => {
              const blocks = editor.document;
              setError(introductionTooLarge(blocks) ? c.introductionTooLarge : '');
              onChange(
                inheritedDocument !== null && JSON.stringify(blocks) === inheritedDocument
                  ? null
                  : blocks,
              );
            }}
            getMentionItems={getMentionItems}
            className="min-h-80 min-w-0"
          />
        </PostEditorMediaContext.Provider>
      </div>
      {(error || media.error) && (
        <p role="alert" className="text-sm text-danger-text">
          {error || media.error}
        </p>
      )}
    </section>
  );
}
