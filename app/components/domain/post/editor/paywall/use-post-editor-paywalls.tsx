import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { toast } from '~/components/ui/primitives/toast';
import { getPaywallCapabilities } from '~/lib/api/compose/paywall.api';
import {
  uploadPostMedia,
  validatePostMediaFile,
} from '~/lib/api/compose-media/post-media-upload.api';
import { getListSession } from '~/lib/lists/list-session';

import type { RenderFilesById } from '../../renderer/types/post-renderer-resources.types';
import { resolvePostImage } from '../../renderer/utils/post-media';
import type { PostEditorMedia } from '../media/post-editor-media-context';
import type { PostEditorInstance } from '../schema/post-editor-schema';
import { resolveEditorFileUrl } from '../serialization/initial-editor-blocks';
import type { PaywallEditorActions } from './paywall-context';
import { paywallCopy, usePaywallCopy } from './paywall-copy';
import {
  assertPaywallDocument,
  getPaywallInsertionTarget,
  insertPaywallGroup,
  parsePaywallOptions,
  PaywallDocumentError,
  type PaywallDocumentErrorCode,
  type PaywallEditorValue,
  type PaywallInsertionTarget,
  unwrapPaywallGroup,
} from './paywall-document';
import {
  assertPaywallEditorSession,
  paywallCapabilitiesQueryKey,
  paywallEditorSessionKey,
} from './paywall-editor-session';
import { PaywallPreview } from './paywall-preview';
import { PaywallSettings } from './paywall-settings';

export function paywallErrorMessage(code: PaywallDocumentErrorCode, language: string) {
  const copy = paywallCopy(language);
  if (code === 'published-payment') return copy.frozen;
  if (code === 'invalid-sale-policy') return copy.saleInvalid;
  if (code === 'mixed-network') return copy.invalidNetwork;
  if (code === 'invalid-selection' || code === 'nested-paywall')
    return copy.invalidSelection;
  if (code === 'protected-boundary') return copy.protectedBoundary;
  return copy.invalidDocument;
}

type SettingsSession = {
  id: string;
  scopeKey: string;
  blockId?: string;
  target?: PaywallInsertionTarget;
  value: PaywallEditorValue | null;
};

/** Forms remain local until Apply; only valid complete blocks reach debounced autosave. */
export function usePostEditorPaywalls({
  editor,
  media,
  viewerId,
  onUploadStateChange,
  generation,
  enabled,
  published,
  disabled,
  language,
}: {
  editor: PostEditorInstance;
  media: PostEditorMedia;
  viewerId: string;
  onUploadStateChange?: (uploading: boolean) => void;
  generation: number;
  enabled: boolean;
  published: boolean;
  disabled: boolean;
  language: string;
}) {
  const copy = usePaywallCopy();
  const client = useQueryClient();
  const scope = { viewerId, generation };
  const scopeKey = paywallEditorSessionKey(scope);
  const [settings, setSettings] = useState<SettingsSession | null>(null);
  const [preview, setPreview] = useState<{ blockId: string; scopeKey: string } | null>(
    null,
  );
  const [thumbnailResources, setThumbnailResources] = useState<{
    scopeKey: string;
    files: RenderFilesById;
  }>({ scopeKey, files: {} });
  const thumbnailFiles =
    thumbnailResources.scopeKey === scopeKey ? thumbnailResources.files : {};
  const uploads = useRef(new Set<AbortController>());
  const current = useRef({
    editor,
    settingsId: settings?.id,
    scopeKey,
    disabled,
    published,
    mounted: true,
  });
  current.current = {
    editor,
    settingsId: settings?.id,
    scopeKey,
    disabled,
    published,
    mounted: current.current.mounted,
  };
  useEffect(() => {
    current.current.mounted = true;
    const requests = uploads.current;
    return () => {
      current.current.mounted = false;
      for (const controller of requests) controller.abort();
      requests.clear();
    };
  }, [scopeKey]);
  const capabilities = useQuery({
    queryKey: paywallCapabilitiesQueryKey(scope),
    queryFn: ({ signal }) => getPaywallCapabilities(signal),
    enabled,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    retry: false,
  });
  const report = (cause: unknown) =>
    toast.add({
      title:
        cause instanceof PaywallDocumentError
          ? paywallErrorMessage(cause.code, language)
          : cause instanceof Error
            ? cause.message
            : copy.applyFailed,
      tone: 'danger',
      appearance: 'soft',
      timeout: 5000,
    });
  const assertCurrent = (settingsId?: string) => {
    const session = getListSession(client);
    assertPaywallEditorSession(scope, current.current.scopeKey, session);
    if (
      !current.current.mounted ||
      current.current.editor !== editor ||
      (settingsId && settings?.scopeKey !== scopeKey) ||
      (settingsId && current.current.settingsId !== settingsId)
    )
      throw new DOMException('Editor session changed', 'AbortError');
  };
  const closeSettings = () => {
    for (const controller of uploads.current) controller.abort();
    uploads.current.clear();
    current.current.settingsId = undefined;
    setSettings(null);
    if (editor.isEditable)
      requestAnimationFrame(() => {
        if (current.current.mounted && current.current.editor === editor) editor.focus();
      });
  };
  const create = (blockIds?: string[]) => {
    if (!enabled || published || disabled) return;
    try {
      assertCurrent();
      const target = getPaywallInsertionTarget(editor, blockIds);
      setSettings({ id: crypto.randomUUID(), scopeKey, target, value: null });
    } catch (cause) {
      report(cause);
    }
  };
  const edit = (blockId: string) => {
    if (!enabled || disabled) return;
    const block = editor.getBlock(blockId);
    if (block?.type !== 'paywall') return;
    setSettings({
      id: crypto.randomUUID(),
      scopeKey,
      blockId,
      value: { ...block.props },
    });
  };
  const apply = (value: PaywallEditorValue) => {
    assertCurrent(settings?.id);
    if (!settings || current.current.disabled) return;
    try {
      if (current.current.published) throw new PaywallDocumentError('published-payment');
      if (settings.blockId) {
        const block = editor.getBlock(settings.blockId);
        if (block?.type !== 'paywall' || block.props.key !== value.key)
          throw new PaywallDocumentError('invalid-selection');
        assertPaywallDocument(
          editor.document.map((item) =>
            item.id === block.id ? { ...item, props: { ...item.props, ...value } } : item,
          ),
        );
        editor.updateBlock(block.id, { props: value });
      } else {
        if (!enabled || !settings.target)
          throw new PaywallDocumentError('published-payment');
        const inserted = insertPaywallGroup(editor, value, settings.target);
        const target = inserted.children[0] ?? inserted;
        editor.setTextCursorPosition(target, 'start');
      }
      closeSettings();
    } catch (cause) {
      if (cause instanceof PaywallDocumentError)
        throw new Error(paywallErrorMessage(cause.code, language));
      throw cause;
    }
  };
  const unwrap = () => {
    assertCurrent(settings?.id);
    if (!settings?.blockId || current.current.disabled || current.current.published)
      return;
    unwrapPaywallGroup(editor, settings.blockId);
    closeSettings();
  };
  const uploadThumbnail = async (file: File) => {
    const id = settings?.id;
    assertCurrent(id);
    if (current.current.published) throw new Error(copy.frozen);
    if (!id || validatePostMediaFile(file) !== 'image')
      throw new Error(copy.uploadFailed);
    const controller = new AbortController();
    uploads.current.add(controller);
    onUploadStateChange?.(true);
    try {
      // A teaser is deliberately public; never mark a shared paid asset PUBLIC.
      const result = await uploadPostMedia({
        file,
        signal: controller.signal,
        assertCurrent: () => assertCurrent(id),
      });
      assertCurrent(id);
      setThumbnailResources((previous) => ({
        scopeKey,
        files: {
          ...(previous.scopeKey === scopeKey ? previous.files : {}),
          [result.fileId]: {
            id: result.fileId,
            mimeType: file.type,
            publicUrl: result.url,
            renderCache: null,
            nsfwStatus: 'PENDING',
          },
        },
      }));
      return JSON.stringify({ fileId: result.fileId, url: result.url });
    } finally {
      uploads.current.delete(controller);
      onUploadStateChange?.(uploads.current.size > 0);
    }
  };
  const filesById = { ...media.filesById, ...thumbnailFiles };
  const thumbnailChoices = Object.values(filesById).flatMap((file) => {
    if (!file.mimeType?.startsWith('image/') || resolvePostImage(file).isNsfwBlocked)
      return [];
    const url = resolveEditorFileUrl(file);
    return url ? [{ fileId: file.id, url, label: copy.thumbnail }] : [];
  });
  // Changing one group must not offer a different network from the rest of the post.
  let otherNetwork: string | undefined;
  for (const block of editor.document)
    if (block.type === 'paywall' && block.id !== settings?.blockId) {
      try {
        otherNetwork = parsePaywallOptions(block.props.optionsJson)[0]?.network;
      } catch {
        /* Existing malformed data is handled by document validation. */
      }
      if (otherNetwork) break;
    }
  const available =
    capabilities.data && otherNetwork
      ? {
          ...capabilities.data,
          currencies: capabilities.data.currencies.filter(
            (currency) => currency.network === otherNetwork,
          ),
        }
      : capabilities.data;
  const previewBlock =
    preview?.scopeKey === scopeKey ? editor.getBlock(preview.blockId) : undefined;
  const actions: PaywallEditorActions = {
    enabled,
    published,
    disabled,
    create,
    edit,
    preview: (blockId) => {
      if (!disabled) setPreview({ blockId, scopeKey });
    },
  };
  return {
    actions,
    create,
    overlays: (
      <>
        {settings && settings.scopeKey === scopeKey && (
          <PaywallSettings
            key={settings.id}
            open
            initialValue={settings.value}
            capabilities={available ?? null}
            published={published}
            disabled={disabled}
            loading={capabilities.isPending}
            capabilityError={capabilities.error?.message}
            onRetry={() => {
              void capabilities.refetch();
            }}
            onOpenChange={(open) => {
              if (!open) closeSettings();
            }}
            onApply={apply}
            onUnwrap={settings.blockId && !published ? unwrap : undefined}
            thumbnailChoices={thumbnailChoices}
            onUploadThumbnail={published ? undefined : uploadThumbnail}
          />
        )}
        {previewBlock?.type === 'paywall' && (
          <PaywallPreview
            key={previewBlock.id}
            open
            onOpenChange={(open) => {
              if (!open) setPreview(null);
            }}
            block={previewBlock}
            editor={editor}
            media={{ ...media, filesById }}
          />
        )}
      </>
    ),
  };
}
