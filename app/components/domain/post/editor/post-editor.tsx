import { en, ja, ko } from '@boutlet/blocknote-core/locales';
import { useCreateBlockNote } from '@boutlet/blocknote-react';
import { useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBeforeUnload, useBlocker, useNavigate } from 'react-router';
import { cn } from 'tailwind-variants';

import type { ChannelPreview, UserPreview } from '~/common/types/data.types';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '~/components/ui/primitives/alert-dialog';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import { ButtonSpinner } from '~/components/ui/primitives/button/button';
import { toast } from '~/components/ui/primitives/toast';
import { useTheme } from '~/hooks/use-theme';
import type { ComposeDraftInput } from '~/lib/api/compose/compose.api';
import type {
  DraftBundleDraft,
  DraftBundleResult,
} from '~/lib/api/posts/types/post.types';
import { getLocalizedChannelName } from '~/lib/channels/channel-presentation';
import { uiLanguage, uiText, useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { getListSession } from '~/lib/lists/list-session';
import { acquireRecoveryActivity } from '~/lib/native/recovery-activity';
import { invalidateEditedPost } from '~/lib/posts/actions/post-actions-cache';
import { isComposeChannelNavigation } from '~/lib/posts/compose/compose-channel-location';
import type { ComposeDraftDependencies } from '~/lib/posts/compose/compose-draft-controller';
import { useComposeDraft } from '~/lib/posts/compose/use-compose-draft';

import { insertPostEditorBlockFromPaste } from './blocks/post-editor-paste';
import { usePostEditorLinkPreviews } from './blocks/use-post-editor-link-previews';
import { usePostEditorMentions } from './blocks/use-post-editor-mentions';
import { ComposeChannelPicker } from './compose-channel-picker';
import { parseCarouselItems } from './media/image-carousel-editor-utils';
import {
  filesFromEditorTransfer,
  PostEditorFileDropExtension,
} from './media/post-editor-file-insertion';
import { PostEditorMediaContext } from './media/post-editor-media-context';
import { usePostEditorMedia } from './media/use-post-editor-media';
import { PaywallEditorContext } from './paywall/paywall-context';
import { PaywallDocumentError } from './paywall/paywall-document';
import { PostEditorPaywallGuardExtension } from './paywall/paywall-guard';
import {
  paywallErrorMessage,
  usePostEditorPaywalls,
} from './paywall/use-post-editor-paywalls';
import {
  createPostEditorSchema,
  type PostEditorInstance,
} from './schema/post-editor-schema';
import { assertEditorDocumentSupported } from './serialization/assert-editor-document';
import { hasPublishableContent } from './serialization/has-publishable-content';
import { getInitialEditorBlocks } from './serialization/initial-editor-blocks';
import { PaidServiceEditorProvider } from './service/service-context';
import {
  CryptoTickerEditorProvider,
  EditorCryptoTickerButton,
} from './ticker/crypto-ticker-context';
import { BoutletEditorView } from './ui/boutlet-editor-view';
import { EditorHeadingMenu } from './ui/editor-heading-menu';
import { EditorMediaButtons } from './ui/editor-media-buttons';
import { EditorPaidContentMenu } from './ui/editor-paid-content-menu';

export type PostEditorBundle = Pick<
  DraftBundleResult,
  'filesById' | 'linkPreviewsById' | 'paywallsByKey'
> & {
  draft:
    | (Pick<
        DraftBundleDraft,
        'id' | 'title' | 'document' | 'channel' | 'accessMode' | 'updatedAt'
      > & { type?: DraftBundleDraft['type'] })
    | null;
};

export interface PostEditorProps {
  viewer: Pick<UserPreview, 'id' | 'displayName' | 'handle' | 'currentAvatar'>;
  initialBundle: PostEditorBundle | null;
  composeChannel?: {
    value: ChannelPreview | null;
    onChange: (channel: ChannelPreview | null) => void;
    pending: boolean;
    readOnly?: boolean;
  };
  mode?: 'compose' | 'edit';
  /** Explicit opt-in for persistence paths that support paid section blocks. */
  allowPaywalls?: boolean;
  sessionKey: string;
  onDiscarded: () => void;
  persistence?: Partial<ComposeDraftDependencies>;
  reference?: ReactNode;
  /** Context metadata shares the exact ordered body snapshot; never saves independently. */
  draftMetadata?: Pick<ComposeDraftInput, 'choice'>;
  /** Persisted metadata, before URL preferences or local edits, seeds the autosave baseline. */
  initialDraftMetadata?: Pick<ComposeDraftInput, 'choice'>;
  publishDisabled?: boolean;
  onLockedChange?: (locked: boolean) => void;
  publicChannelsOnly?: boolean;
  publishLabel?: string;
  publishSuccessLabel?: string;
  /** Signal publishing includes submission; its primary button is the action. */
  confirmPublish?: boolean;
  recoveryLabel?: string;
  editSubmission?: {
    canResubmit: boolean;
    description: string;
    submit: (saved: {
      postId: string;
      updatedAt: string;
    }) => Promise<{ unchanged: boolean }>;
  };
}

export default function PostEditor(props: PostEditorProps) {
  const ui = useUiTranslation();
  const initial = useMemo(() => {
    try {
      if (
        props.mode !== 'edit' &&
        (props.initialBundle?.draft?.accessMode === 'PREMIUM' ||
          (!props.allowPaywalls &&
            Object.keys(props.initialBundle?.paywallsByKey ?? {}).length))
      ) {
        throw new Error(ui('editor.thisDraftIncludesPaidContentYouLlBeAbleTo_0795a'));
      }
      return {
        blocks: getInitialEditorBlocks({
          structure: props.initialBundle?.draft?.document?.structure ?? null,
          legacyTitle: props.initialBundle?.draft?.title,
          filesById: props.initialBundle?.filesById ?? {},
          linkPreviewsById: props.initialBundle?.linkPreviewsById ?? {},
          paywallsByKey: props.initialBundle?.paywallsByKey ?? {},
        }),
        error: null,
      };
    } catch (cause) {
      return {
        blocks: null,
        error:
          cause instanceof Error
            ? cause.message
            : ui('editor.weCouldnTOpenYourDraft_6680c'),
      };
    }
  }, [props.initialBundle, props.mode, props.allowPaywalls, ui]);
  if (initial.error)
    return (
      <div className="space-y-5 py-12">
        <h1 className="text-xl font-semibold">
          {props.mode === 'edit'
            ? ui('editor.pleaseCheckTheOriginalPost_f2ec5')
            : ui('editor.pleaseCheckYourSavedDraft_0e6c0')}
        </h1>
        <p role="alert" className="text-sm text-muted-foreground">
          {initial.error}
        </p>
        <p className="text-sm text-muted-foreground">
          {props.mode === 'edit'
            ? ui('editor.yourOriginalPostHasnTChanged_1d1cd')
            : ui('editor.youCanStartANewPostWhileKeepingYourExisting_9ce0e')}
        </p>
        <Button onClick={props.onDiscarded}>
          {props.mode === 'edit'
            ? ui('editor.backToPost_c719c')
            : ui('editor.startANewPost_e6173')}
        </Button>
      </div>
    );
  return <EditablePost {...props} initialBlocks={initial.blocks} />;
}

function EditablePost({
  viewer,
  initialBundle,
  composeChannel,
  sessionKey,
  onDiscarded,
  mode = 'compose',
  allowPaywalls = false,
  persistence,
  reference,
  draftMetadata,
  initialDraftMetadata,
  publishDisabled = false,
  onLockedChange,
  publicChannelsOnly,
  publishLabel,
  publishSuccessLabel,
  confirmPublish = true,
  recoveryLabel,
  editSubmission,
  initialBlocks,
}: PostEditorProps & {
  initialBlocks: ReturnType<typeof getInitialEditorBlocks>;
}) {
  useEffect(() => acquireRecoveryActivity(), []);
  const ui = useUiTranslation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const editing = mode === 'edit';
  const [generation] = useState(() => getListSession(client).generation);
  const [theme] = useTheme();
  const language = uiLanguage(useUiLanguage());
  const schema = useMemo(() => createPostEditorSchema(language), [language]);
  // Keep the current document when rebuilding BlockNote's dictionary on a language change.
  const [editorBlocks, setEditorBlocks] = useState(initialBlocks);
  const editorRef = useRef<PostEditorInstance | null>(null);
  const getEditor = useCallback(() => editorRef.current, []);
  const mediaPostId = useRef(initialBundle?.draft?.id ?? null);
  const getMediaPostId = useCallback(() => mediaPostId.current, []);
  const [paywallUploading, setPaywallUploading] = useState(false);
  const media = usePostEditorMedia({
    getEditor,
    viewerId: viewer.id,
    initialFilesById: initialBundle?.filesById,
    getPostId: getMediaPostId,
  });
  const mediaPending = media.isProcessing || paywallUploading;
  const channel = composeChannel
    ? composeChannel.value
    : (initialBundle?.draft?.channel ?? null);
  const [validation, setValidation] = useState<string | null>(null);
  const [validationIsUploadNotice, setValidationIsUploadNotice] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [leaveSaving, setLeaveSaving] = useState(false);
  const [savePending, setSavePending] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const allowNavigation = useRef(false);
  const editor = useCreateBlockNote(
    {
      schema,
      dictionary: language === 'en' ? en : language === 'ja' ? ja : ko,
      initialContent: editorBlocks,
      uploadFile: media.uploadFile,
      pasteHandler: ({ event, defaultPasteHandler }) => {
        const files = filesFromEditorTransfer(event.clipboardData);
        if (!files.length) {
          const current = editorRef.current;
          const text = event.clipboardData?.getData('text/plain') ?? '';
          if (current && insertPostEditorBlockFromPaste(current, text)) return true;
          return defaultPasteHandler();
        }
        void media
          .insertFiles(files)
          .catch((cause) => setActionError(errorMessage(cause)));
        return true;
      },
      extensions: [
        PostEditorPaywallGuardExtension({
          published: editing,
          enabled: allowPaywalls,
          onBlocked: (code) =>
            toast.add({
              title: paywallErrorMessage(code, language),
              tone: 'danger',
              appearance: 'soft',
              timeout: 5000,
            }),
        }),
        PostEditorFileDropExtension({
          insertFiles: media.insertFiles,
          onError: (cause) => setActionError(errorMessage(cause)),
        }),
      ],
    },
    [schema, language, editing, allowPaywalls],
  );
  const bindMediaEditor = media.bindEditor;
  useEffect(() => {
    editorRef.current = editor;
    const unbind = bindMediaEditor(editor);
    return () => {
      unbind();
      editorRef.current = null;
    };
  }, [editor, bindMediaEditor]);
  const getMentionItems = usePostEditorMentions(editor);
  const [initialValue] = useState<ComposeDraftInput>(() => ({
    editorDocument: editor.document,
    ...initialDraftMetadata,
    // Seed the legacy title so the first snapshot saves its Heading migration.
    ...(editing
      ? {}
      : {
          title: initialBundle?.draft?.title || undefined,
          // Compare against the persisted destination so permission resets are saved.
          channelId: initialBundle?.draft ? initialBundle.draft.channel?.id : channel?.id,
          accessMode: 'FREE' as const,
        }),
  }));
  const draft = useComposeDraft({
    viewerId: viewer.id,
    sessionKey,
    mode,
    initialValue,
    initialPostId: initialBundle?.draft?.id,
    initialPostType: initialBundle?.draft?.type ?? (editing ? null : 'NOTE'),
    initialUpdatedAt: initialBundle?.draft?.updatedAt,
    dependencies: persistence,
  });
  mediaPostId.current = draft.postId;
  const locked =
    leaving ||
    !!composeChannel?.pending ||
    (editing && (savePending || leaveSaving || draft.status === 'saving')) ||
    ['recovering', 'publishing', 'published', 'deleting', 'deleted'].includes(
      draft.status,
    );
  useEffect(() => {
    onLockedChange?.(locked || mediaPending);
  }, [locked, mediaPending, onLockedChange]);
  const paywall = usePostEditorPaywalls({
    editor,
    media,
    viewerId: viewer.id,
    onUploadStateChange: setPaywallUploading,
    generation,
    enabled: allowPaywalls,
    published: editing,
    disabled: locked || mediaPending,
    language,
  });
  usePostEditorLinkPreviews(editor, !locked);
  const updateDraft = draft.updateFromEditor;
  const [hasContent, setHasContent] = useState(() =>
    hasPublishableContent(editor.document),
  );
  const snapshot = useCallback(() => {
    try {
      assertEditorDocumentSupported(editor.document);
      setValidation(null);
      setValidationIsUploadNotice(false);
      return {
        editorDocument: editor.document,
        ...draftMetadata,
        ...(editing ? {} : { channelId: channel?.id, accessMode: 'FREE' as const }),
      };
    } catch (cause) {
      const message =
        cause instanceof PaywallDocumentError
          ? paywallErrorMessage(cause.code, language)
          : cause instanceof Error
            ? cause.message
            : ui('editor.thisDocumentCanTBeSavedYet_8acd6');
      setValidation(message);
      // Empty galleries are expected while writing; retain the publishing guard
      // without inserting a temporary alert above the editor as photos are added.
      setValidationIsUploadNotice(
        message === ui('editor.finishPhotoUploads') &&
          hasIncompleteCarouselImages(editor.document),
      );
      return null;
    }
  }, [editor, channel?.id, editing, ui, language, draftMetadata]);
  const changed = useCallback(() => {
    setEditorBlocks(editor.document);
    setHasContent(hasPublishableContent(editor.document));
    if (mediaPending || locked) return;
    const value = snapshot();
    if (value) {
      try {
        updateDraft(value);
      } catch (cause) {
        setActionError(errorMessage(cause));
      }
    }
  }, [editor, mediaPending, locked, snapshot, updateDraft]);
  useEffect(changed, [changed]);
  const shouldBlock =
    !allowNavigation.current &&
    (draft.dirty ||
      mediaPending ||
      (locked && draft.status !== 'published' && draft.status !== 'deleted') ||
      !!validation);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !allowNavigation.current &&
      shouldBlock &&
      (editing || !isComposeChannelNavigation(currentLocation, nextLocation)),
  );
  useBeforeUnload(
    useCallback(
      (event) => {
        if (!allowNavigation.current && shouldBlock) {
          event.preventDefault();
          event.returnValue = '';
        }
      },
      [shouldBlock],
    ),
  );
  const refreshEditedPost = async () => {
    await invalidateEditedPost(client, viewer.id, draft.postId!, generation);
    const current = getListSession(client);
    if (
      current.generation !== generation ||
      (current.session && current.session.viewerId !== viewer.id)
    )
      throw new DOMException(
        ui('editor.yourLoginInformationHasChanged_708d2'),
        'AbortError',
      );
  };
  const save = async (resubmit = false) => {
    if (locked || mediaPending) return;
    if (resubmit && (!editSubmission?.canResubmit || !editing || publishDisabled)) return;
    setActionError(null);
    const value = snapshot();
    if (!value) return;
    if (editing) setSavePending(true);
    try {
      draft.update(value);
      await draft.flush();
      if (editing) {
        let unchanged = false;
        if (resubmit) {
          const saved = draft.getSnapshot();
          if (!saved.postId || !saved.savedAt)
            throw new Error(ui('editor.signalResubmitFailed'));
          ({ unchanged } = await editSubmission!.submit({
            postId: saved.postId,
            updatedAt: saved.savedAt,
          }));
        }
        await refreshEditedPost();
        const saved = draft.getSnapshot();
        if (!saved.postId || !saved.savedAt)
          throw new Error(ui('editor.weCouldnTReadThePostUpdateResponse_4ef7a'));
        draft.cancelPending();
        setLeaving(true);
        allowNavigation.current = true;
        toast.add({
          title: resubmit
            ? ui(
                unchanged
                  ? 'editor.signalResubmitUnchanged'
                  : 'editor.signalResubmitSuccess',
              )
            : ui('editor.postUpdated_68078'),
          tone: 'success',
        });
        void navigate(`/posts/${encodeURIComponent(saved.postId)}`, { replace: true });
      } else {
        toast.add({ title: ui('editor.draftSaved_ccfc0'), tone: 'success' });
      }
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setSavePending(false);
    }
  };
  const publish = async () => {
    if (locked || mediaPending || !hasContent || publishDisabled) return;
    setActionError(null);
    const value = snapshot();
    if (!value) {
      setPublishOpen(false);
      return;
    }
    try {
      draft.update(value);
      const result = await draft.publish();
      allowNavigation.current = true;
      void client.invalidateQueries({
        queryKey: ['lists', 'posts'],
        refetchType: 'none',
      });
      toast.add({
        title: publishSuccessLabel ?? ui('editor.postPublished_79cfb'),
        tone: 'success',
      });
      if (result.post) void navigate(`/posts/${encodeURIComponent(result.post.id)}`);
    } catch (cause) {
      setActionError(errorMessage(cause));
    }
  };
  const discard = async () => {
    if (locked || mediaPending) return;
    setActionError(null);
    try {
      await draft.discard();
      toast.add({ title: ui('editor.draftDeleted_866e7'), tone: 'success' });
      onDiscarded();
    } catch (cause) {
      setActionError(errorMessage(cause));
    }
  };
  const leaveAfterSave = async () => {
    if (locked || mediaPending || blocker.state !== 'blocked') return;
    const value = snapshot();
    if (!value) return;
    setLeaveSaving(true);
    setActionError(null);
    try {
      draft.update(value);
      await draft.flush();
      if (editing) {
        await refreshEditedPost();
        toast.add({
          title: ui('editor.postUpdated_68078'),
          tone: 'success',
        });
      }
      draft.cancelPending();
      setLeaving(true);
      allowNavigation.current = true;
      blocker.proceed();
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setLeaveSaving(false);
    }
  };
  const visibleValidation = validationIsUploadNotice ? null : validation;
  const inlineError =
    visibleValidation || actionError || draft.error?.message || media.error;
  const cache = viewer.currentAvatar?.renderCache;
  const statusLabel =
    draft.status === 'recovering'
      ? ui('editor.signalRefreshing')
      : mediaPending
        ? ui('editor.uploadingFile_f65b0')
        : validation
          ? ui('editor.documentNeedsAttention_a8045')
          : draft.status === 'saving'
            ? ui('editor.saving_075d5')
            : editing && draft.status === 'pending'
              ? ui('editor.unsavedChanges_6fd35')
              : draft.status === 'error'
                ? ui('editor.couldnTSave_84c17')
                : draft.status === 'saved' || draft.savedAt
                  ? editing
                    ? ui('editor.saveAfterEditing_41d57')
                    : ui('editor.draftSaved_bfa1e')
                  : editing
                    ? ui('editor.saveAfterEditing_41d57')
                    : ui('editor.changesSaveAutomatically_64cb4');
  const canDiscardDraft =
    !editing &&
    statusLabel === ui('editor.draftSaved_bfa1e') &&
    !!draft.postId &&
    !locked &&
    !mediaPending;
  return (
    <PaidServiceEditorProvider
      key={viewer.id}
      editor={editor}
      disabled={locked || mediaPending}
      sessionViewerId={viewer.id}
    >
      <CryptoTickerEditorProvider editor={editor} disabled={locked || mediaPending}>
        <PaywallEditorContext.Provider value={paywall.actions}>
          <div className="flex min-h-[calc(100dvh-1rem)] flex-col t:min-h-[calc(100dvh-1.5rem)]">
            <h1 className="sr-only">
              {editing ? ui('editor.editPost_7a683') : ui('editor.writeAPost_382e8')}
            </h1>
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-surface px-5 py-3 t:-mx-6 t:px-6 d:sticky d:top-0 d:z-20 d:bg-surface/90 d:backdrop-blur-xl">
              <div className="mx-auto flex w-full flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-1">
                  <span
                    role="status"
                    aria-label={
                      editing
                        ? ui('editor.postEditingStatus_e62a0')
                        : ui('editor.draftSavingStatus_e518d')
                    }
                    className="flex items-center gap-2 text-xs text-muted-foreground"
                  >
                    {draft.status === 'saving' || mediaPending ? (
                      <ButtonSpinner className="size-4 animate-spin" />
                    ) : statusLabel === ui('editor.draftSaved_bfa1e') ||
                      draft.status === 'saved' ? (
                      <Check className="size-4 text-brand-text" />
                    ) : null}
                    {statusLabel}
                  </span>
                  {canDiscardDraft && (
                    <Button
                      appearance="ghost"
                      tone="danger"
                      size="xs"
                      aria-label={ui('editor.deleteDraft_5d07a')}
                      onClick={() => {
                        setActionError(null);
                        setDiscardOpen(true);
                      }}
                    >
                      {ui('editor.delete_fc81e')}
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {editing && (
                    <Button
                      appearance="ghost"
                      tone="neutral"
                      size="sm"
                      disabled={locked}
                      onClick={onDiscarded}
                    >
                      {ui('editor.cancel_19b2d')}
                    </Button>
                  )}
                  {editing && (
                    <Button
                      appearance={editSubmission?.canResubmit ? 'outline' : 'solid'}
                      tone={editSubmission?.canResubmit ? 'neutral' : 'brand'}
                      size="sm"
                      loading={draft.status === 'saving' || savePending}
                      disabled={
                        locked ||
                        mediaPending ||
                        !!validation ||
                        (editing && (!draft.dirty || !hasContent))
                      }
                      onClick={() => void save()}
                    >
                      {ui('editor.saveChanges_21db6')}
                    </Button>
                  )}
                  {editing && editSubmission?.canResubmit && (
                    <Button
                      size="sm"
                      loading={savePending}
                      disabled={
                        locked ||
                        mediaPending ||
                        !!validation ||
                        !hasContent ||
                        publishDisabled
                      }
                      onClick={() => void save(true)}
                    >
                      {ui('editor.signalResubmitAction')}
                    </Button>
                  )}
                  {!editing && (
                    <Button
                      size="sm"
                      disabled={
                        locked ||
                        mediaPending ||
                        !hasContent ||
                        !!validation ||
                        publishDisabled
                      }
                      loading={draft.status === 'publishing'}
                      onClick={() => {
                        setActionError(null);
                        if (confirmPublish) setPublishOpen(true);
                        else void publish();
                      }}
                      className="t:px-4"
                    >
                      {publishLabel ?? ui('editor.publishPost_081a9')}
                    </Button>
                  )}
                </div>
              </div>
            </header>
            <div
              className={cn(
                'mx-auto flex w-full max-w-3xl min-w-0 flex-1 flex-col',
                editing ? undefined : 'px-3 t:px-5 d:px-4 x:px-0',
              )}
            >
              {editing && editSubmission && (
                <p className="mt-5 text-sm text-muted-foreground" role="status">
                  {editSubmission.description}
                </p>
              )}
              {reference && (
                <div className="relative mt-6" data-slot="compose-reference">
                  {reference}
                  <span
                    aria-hidden="true"
                    className="absolute top-full left-7 h-8 border-l-2 border-border-subtle"
                  />
                </div>
              )}
              {editing ? (
                <div className="flex items-center justify-between gap-4 px-1 py-6">
                  <h2 className="text-lg font-semibold">{ui('editor.editPost_7a683')}</h2>
                  <span className="text-sm text-muted-foreground">
                    {channel?.name ?? ui('editor.personalPost_273eb')}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-4 px-1 py-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar
                      size="lg"
                      src={cache?.derivatives?.md?.url || cache?.original?.url}
                      fallback={
                        cache?.original?.blurhash ? (
                          <AvatarBlurhash hash={cache.original.blurhash} />
                        ) : (
                          viewer.displayName?.slice(0, 1) || '?'
                        )
                      }
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{viewer.displayName}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        @{viewer.handle}
                      </p>
                    </div>
                  </div>
                  {composeChannel && (
                    <ComposeChannelPicker
                      viewerId={viewer.id}
                      value={channel}
                      onChange={composeChannel.onChange}
                      disabled={locked || composeChannel.readOnly}
                      publicOnly={publicChannelsOnly}
                    />
                  )}
                </div>
              )}
              <div className="mb-2 flex flex-wrap items-center gap-2 border-b border-border-subtle pb-3">
                <EditorHeadingMenu editor={editor} disabled={locked || mediaPending} />
                <EditorMediaButtons
                  grouped
                  editor={editor}
                  disabled={locked || mediaPending}
                  onSelectFiles={(files) =>
                    void media
                      .insertFiles(files)
                      .catch((cause) => setActionError(errorMessage(cause)))
                  }
                />
                <EditorCryptoTickerButton />
                <EditorPaidContentMenu
                  editor={editor}
                  disabled={locked || mediaPending}
                />
                {draft.postType && (
                  <span
                    role="status"
                    aria-label={ui('editor.postType_49ffe')}
                    title={ui('editor.typeOfTheLastSavedPost_26e01')}
                    className={cn(
                      'ml-auto rounded-full border border-border-subtle bg-neutral-soft px-2.5 py-1 text-xs font-medium text-muted-foreground',
                      { 'text-brand-text': draft.postType === 'ARTICLE' },
                    )}
                  >
                    {draft.postType === 'NOTE'
                      ? ui('editor.postNote')
                      : draft.postType === 'ARTICLE'
                        ? ui('editor.postArticle')
                        : draft.postType}
                  </span>
                )}
              </div>
              {inlineError && (
                <div
                  role="alert"
                  className="mb-5 rounded-xl bg-danger-soft p-3 text-sm text-danger-text"
                >
                  <p>{inlineError}</p>
                  {recoveryLabel && draft.canRecover && (
                    <Button
                      appearance="outline"
                      tone="neutral"
                      size="sm"
                      className="mt-3"
                      disabled={locked || mediaPending}
                      onClick={() => {
                        setActionError(null);
                        void draft
                          .recover()
                          .catch((cause) => setActionError(errorMessage(cause)));
                      }}
                    >
                      {recoveryLabel}
                    </Button>
                  )}
                </div>
              )}
              <PostEditorMediaContext.Provider value={media}>
                <BoutletEditorView
                  editor={editor}
                  theme={theme ?? 'light'}
                  editable={!locked}
                  onChange={changed}
                  getMentionItems={getMentionItems}
                  className="min-h-80 flex-1"
                />
              </PostEditorMediaContext.Provider>
              {paywall.overlays}
              <AlertDialog
                open={publishOpen}
                onOpenChange={(open) => {
                  if (!locked) setPublishOpen(open);
                }}
              >
                <AlertDialogContent size="sm">
                  <AlertDialogTitle>
                    {ui('editor.publishThisPost_16504')}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {channel
                      ? ui('editor.yourPostWillBePublishedInValue_96c99', {
                          p0: getLocalizedChannelName(channel, language),
                        })
                      : ui('editor.yourPostWillAppearOnYourProfile_63ced')}{' '}
                    {ui('editor.weLlSaveYourLatestChangesBeforePublishing_25426')}
                  </AlertDialogDescription>
                  {actionError && (
                    <p role="alert" className="mt-3 text-sm text-danger-text">
                      {actionError}
                    </p>
                  )}
                  <AlertDialogFooter>
                    <Button
                      appearance="outline"
                      tone="neutral"
                      disabled={locked}
                      onClick={() => setPublishOpen(false)}
                    >
                      {ui('editor.cancel_19b2d')}
                    </Button>
                    <Button
                      loading={draft.status === 'publishing'}
                      disabled={locked}
                      onClick={() => void publish()}
                    >
                      {ui('editor.publish_6627c')}
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <AlertDialog
                open={discardOpen}
                onOpenChange={(open) => {
                  if (!locked) setDiscardOpen(open);
                }}
              >
                <AlertDialogContent size="sm">
                  <AlertDialogTitle>
                    {ui('editor.deleteThisDraft_6511f')}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {ui('editor.yourWritingAndSavedDraftWillBeDeletedThisCan_8a2aa')}
                  </AlertDialogDescription>
                  {actionError && (
                    <p role="alert" className="mt-3 text-sm text-danger-text">
                      {actionError}
                    </p>
                  )}
                  <AlertDialogFooter>
                    <Button
                      appearance="outline"
                      tone="neutral"
                      disabled={locked}
                      onClick={() => setDiscardOpen(false)}
                    >
                      {ui('editor.cancel_19b2d')}
                    </Button>
                    <Button
                      tone="danger"
                      loading={draft.status === 'deleting'}
                      disabled={locked}
                      onClick={() => void discard()}
                    >
                      {ui('editor.delete_fc81e')}
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <AlertDialog
                open={blocker.state === 'blocked'}
                onOpenChange={(open) => {
                  if (!open && blocker.state === 'blocked' && !leaveSaving && !locked)
                    blocker.reset();
                }}
              >
                <AlertDialogContent size="md">
                  <AlertDialogTitle>
                    {editing
                      ? ui('editor.leaveTheEditor_db7b2')
                      : ui('editor.leaveThisDraft_4066a')}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {mediaPending
                      ? ui('editor.anUploadIsInProgressLeavingWillCancelIt_102f1')
                      : ui('editor.youHaveChangesThatHavenTBeenSavedYet_61b12')}
                  </AlertDialogDescription>
                  {(actionError || validation) && (
                    <p role="alert" className="mt-3 text-sm text-danger-text">
                      {actionError || validation}
                    </p>
                  )}
                  <AlertDialogFooter className="flex-wrap">
                    <Button
                      appearance="ghost"
                      tone="neutral"
                      disabled={leaveSaving || locked}
                      onClick={() => {
                        if (blocker.state === 'blocked') blocker.reset();
                      }}
                    >
                      {ui('editor.keepWriting_5ee3e')}
                    </Button>
                    <Button
                      appearance="outline"
                      tone="neutral"
                      disabled={leaveSaving || locked}
                      onClick={() => {
                        if (blocker.state === 'blocked') {
                          draft.cancelPending();
                          setLeaving(true);
                          allowNavigation.current = true;
                          blocker.proceed();
                        }
                      }}
                    >
                      {ui('editor.leaveWithoutSaving_6c825')}
                    </Button>
                    <Button
                      loading={leaveSaving}
                      disabled={
                        locked || mediaPending || !!validation || (editing && !hasContent)
                      }
                      onClick={() => void leaveAfterSave()}
                    >
                      {ui('editor.saveAndLeave_205fd')}
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </PaywallEditorContext.Provider>
      </CryptoTickerEditorProvider>
    </PaidServiceEditorProvider>
  );
}
function errorMessage(cause: unknown) {
  return cause instanceof Error
    ? cause.message
    : uiText('editor.weCouldnTCompleteYourRequestPleaseTryAgain_14ad1');
}
function hasIncompleteCarouselImages(blocks: PostEditorInstance['document']): boolean {
  let incomplete = false;
  const visit = (document: PostEditorInstance['document']) => {
    for (const block of document) {
      if (block.type === 'imageCarousel') {
        const items = parseCarouselItems(block.props.itemsJson);
        if (!items.length || items.some((item) => !item.fileId)) incomplete = true;
      }
      visit(block.children);
    }
  };
  try {
    visit(blocks);
    return incomplete;
  } catch {
    // Corrupt galleries remain errors, even alongside another empty gallery.
    return false;
  }
}
