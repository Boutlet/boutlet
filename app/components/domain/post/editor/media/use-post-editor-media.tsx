import { useQueryClient } from '@tanstack/react-query';
import { CircleAlertIcon, CircleCheckIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { ImageCarouselItem } from '~/common/types/post-blocks-v1.types';
import { ButtonSpinner } from '~/components/ui/primitives/button';
import { toast } from '~/components/ui/primitives/toast';
import {
  type UploadedPostMedia,
  uploadPostMedia,
  validatePostMediaFile,
} from '~/lib/api/compose-media/post-media-upload.api';
import { useUiTranslation } from '~/lib/i18n';
import { getListSession } from '~/lib/lists/list-session';
import { webSessionGet } from '~/lib/web-session-fetch';

import type { RenderFilesById } from '../../renderer/types/post-renderer.types';
import { resolvePostImage } from '../../renderer/utils/post-media';
import type {
  PartialPostEditorBlock,
  PostEditorInstance,
} from '../schema/post-editor-schema';
import { resolveEditorFileUrl } from '../serialization/initial-editor-blocks';
import {
  carouselCaptionText,
  EDITOR_IMAGE_CAROUSEL_LIMIT,
  findDuplicateCarouselItemUpdates,
  groupEditorMediaFiles,
  moveCarouselItem,
  parseCarouselItems,
  serializeCarouselItems,
} from './image-carousel-editor-utils';
import { assertPostEditorMediaSession } from './post-editor-media-session';

type MediaOptions = {
  viewerId: string;
  getEditor: () => PostEditorInstance | null;
  initialFilesById?: RenderFilesById;
  getPostId?: () => string | null;
  onUploadStateChange?: (uploading: boolean) => void;
  upload?: typeof uploadPostMedia;
  fetchFiles?: (postId: string, signal: AbortSignal) => Promise<RenderFilesById>;
};
export type EditorMediaUpload = {
  blockId: string;
  itemId: string;
  file: File;
  previewUrl: string;
  status: 'queued' | 'uploading' | 'failed' | 'uploaded';
  result?: UploadedPostMedia;
  error?: string;
};
export type EditorMediaInsertion = {
  blockId?: string;
  placement?: 'before' | 'after';
  asCarousel?: boolean;
};

function findPaywall(
  blocks: PostEditorInstance['document'],
  id: string,
  key?: string,
): string | undefined {
  for (const block of blocks) {
    if (block.id === id) return key;
    const found = findPaywall(
      block.children,
      id,
      block.type === 'paywall' ? block.props.key : key,
    );
    if (found) return found;
  }
}
const uploadKey = (blockId: string, itemId: string) => `${blockId}:${itemId}`;
function isTargetPresent(
  editor: PostEditorInstance,
  blockId: string,
  itemId: string,
  kind: 'image' | 'video',
) {
  const block = editor.getBlock(blockId);
  if (block?.type === kind) return itemId === blockId;
  if (kind !== 'image' || block?.type !== 'imageCarousel') return false;
  try {
    return parseCarouselItems(block.props.itemsJson).some((item) => item.id === itemId);
  } catch {
    return false;
  }
}

export function usePostEditorMedia(options: MediaOptions) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const [mountedIdentity] = useState(() => ({
    generation: getListSession(client).generation,
    viewerId: options.viewerId,
  }));
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const requests = useRef(
    new Map<string, { controller: AbortController; toastId: string }>(),
  );
  const records = useRef(new Map<string, EditorMediaUpload>());
  const mounted = useRef(true);
  const [uploads, setUploads] = useState<Record<string, EditorMediaUpload>>({});
  const [uploadedFiles, setUploadedFiles] = useState<RenderFilesById>({});
  const [isProcessing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sync = useCallback(() => {
    if (!mounted.current) return;
    setUploads(Object.fromEntries(records.current));
    const busy =
      requests.current.size > 0 ||
      [...records.current.values()].some((entry) => entry.status === 'queued');
    setProcessing(busy);
    optionsRef.current.onUploadStateChange?.(busy);
  }, []);
  const assertCurrent = useCallback(
    () =>
      assertPostEditorMediaSession(
        getListSession(client),
        mountedIdentity,
        optionsRef.current.viewerId,
      ),
    [client, mountedIdentity],
  );
  useEffect(() => {
    mounted.current = true;
    const pending = requests.current;
    const previews = records.current;
    return () => {
      mounted.current = false;
      for (const request of pending.values()) {
        request.controller.abort();
        toast.close(request.toastId);
      }
      for (const record of previews.values())
        if (record.previewUrl) URL.revokeObjectURL(record.previewUrl);
      pending.clear();
      previews.clear();
    };
  }, []);

  const setRecord = useCallback(
    (blockId: string, itemId: string, patch: Partial<EditorMediaUpload>) => {
      const key = uploadKey(blockId, itemId);
      const existing = records.current.get(key);
      if (existing) records.current.set(key, { ...existing, ...patch });
      sync();
    },
    [sync],
  );

  const performUpload = useCallback(
    async (file: File, blockId: string, itemId: string): Promise<UploadedPostMedia> => {
      assertCurrent();
      const editor = optionsRef.current.getEditor();
      const kind = validatePostMediaFile(file);
      if (!editor || !isTargetPresent(editor, blockId, itemId, kind))
        throw new DOMException(
          ui('editor.theBlockWasDeletedOrTheDocumentChanged_a49a8'),
          'AbortError',
        );
      const key = uploadKey(blockId, itemId);
      const previous = requests.current.get(key);
      if (previous) {
        previous.controller.abort();
        toast.close(previous.toastId);
      }
      const controller = new AbortController();
      const toastId = toast.add({
        title:
          kind === 'image'
            ? ui('editor.uploadingImage_c4c5d')
            : ui('editor.uploadingVideo_00908'),
        description: file.name,
        timeout: 0,
        appearance: 'outline',
        tone: 'neutral',
        icon: <ButtonSpinner className="size-4 animate-spin" />,
      });
      requests.current.set(key, { controller, toastId });
      setError(null);
      setRecord(blockId, itemId, { status: 'uploading', error: undefined });
      try {
        const result = await (optionsRef.current.upload ?? uploadPostMedia)({
          file,
          signal: controller.signal,
          paywallKey: findPaywall(editor.document, blockId),
          assertCurrent,
        });
        controller.signal.throwIfAborted();
        if (
          !mounted.current ||
          optionsRef.current.getEditor() !== editor ||
          !isTargetPresent(editor, blockId, itemId, kind)
        )
          throw new DOMException(
            ui('editor.theBlockWasDeletedOrTheDocumentChanged_a49a8'),
            'AbortError',
          );
        setUploadedFiles((current) => ({
          ...current,
          [result.fileId]: {
            id: result.fileId,
            mimeType: file.type,
            publicUrl: result.url,
            renderCache: null,
            nsfwStatus: 'PENDING',
          },
        }));
        setRecord(blockId, itemId, { status: 'uploaded', result });
        toast.update(toastId, {
          title:
            kind === 'image'
              ? ui('editor.imageUploaded_5d0ff')
              : ui('editor.videoUploaded_8b434'),
          description:
            kind === 'video'
              ? ui('editor.yourVideoWillBeReadyToPlayOnceProcessingIs_258d3')
              : file.name,
          timeout: 3500,
          appearance: 'soft',
          tone: 'success',
          icon: <CircleCheckIcon />,
        });
        return result;
      } catch (cause) {
        const aborted =
          controller.signal.aborted ||
          (cause instanceof DOMException && cause.name === 'AbortError');
        const message =
          cause instanceof Error
            ? cause.message
            : ui('editor.weCouldnTUploadTheFile_9202a');
        setRecord(blockId, itemId, {
          status: 'failed',
          error: aborted ? undefined : message,
        });
        if (!aborted && mounted.current) {
          setError(message);
          toast.update(toastId, {
            title: ui('editor.uploadFailed_1a7c3'),
            description: message,
            timeout: 5000,
            appearance: 'soft',
            tone: 'danger',
            icon: <CircleAlertIcon />,
          });
        } else toast.close(toastId);
        throw cause;
      } finally {
        if (requests.current.get(key)?.controller === controller)
          requests.current.delete(key);
        sync();
      }
    },
    [assertCurrent, setRecord, sync, ui],
  );

  const register = useCallback(
    (file: File, blockId: string, itemId: string) => {
      const key = uploadKey(blockId, itemId);
      const old = records.current.get(key);
      if (old?.previewUrl) URL.revokeObjectURL(old.previewUrl);
      records.current.set(key, {
        blockId,
        itemId,
        file,
        previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : '',
        status: 'queued',
      });
      sync();
    },
    [sync],
  );

  const commitCarouselUpload = useCallback(
    (
      editor: PostEditorInstance,
      blockId: string,
      itemId: string,
      result: UploadedPostMedia,
    ) => {
      const block = editor.getBlock(blockId);
      if (optionsRef.current.getEditor() !== editor || block?.type !== 'imageCarousel')
        return;
      const items = parseCarouselItems(block.props.itemsJson);
      if (!items.some((item) => item.id === itemId)) return;
      editor.transact((tr) => {
        tr.setMeta('addToHistory', false);
        editor.updateBlock(blockId, {
          props: {
            itemsJson: serializeCarouselItems(
              items.map((item) =>
                item.id === itemId ? { ...item, fileId: result.fileId } : item,
              ),
            ),
          },
        });
      });
    },
    [],
  );

  const uploadFile = useCallback(
    async (file: File, blockId?: string) => {
      if (!blockId)
        throw new Error(ui('editor.weCouldnTFindTheUploadBlockPleaseAddIt_26293'));
      register(file, blockId, blockId);
      const result = await performUpload(file, blockId, blockId);
      return {
        props: {
          name: file.name,
          url: result.url,
          ...(file.type.startsWith('image/') ? { fileId: result.fileId } : {}),
        },
      };
    },
    [performUpload, register, ui],
  );

  const runJobs = useCallback(
    async (
      jobs: Array<{ file: File; blockId: string; itemId: string; carousel: boolean }>,
    ) => {
      let next = 0;
      const worker = async () => {
        while (next < jobs.length) {
          const job = jobs[next++];
          const editor = optionsRef.current.getEditor();
          if (
            !editor ||
            !isTargetPresent(
              editor,
              job.blockId,
              job.itemId,
              validatePostMediaFile(job.file),
            )
          ) {
            setRecord(job.blockId, job.itemId, { status: 'failed' });
            continue;
          }
          try {
            const result = await performUpload(job.file, job.blockId, job.itemId);
            if (job.carousel)
              commitCarouselUpload(editor, job.blockId, job.itemId, result);
            else if (
              optionsRef.current.getEditor() === editor &&
              editor.getBlock(job.blockId)
            )
              editor.transact((tr) => {
                tr.setMeta('addToHistory', false);
                editor.updateBlock(job.blockId, {
                  props: {
                    url: result.url,
                    ...(job.file.type.startsWith('image/')
                      ? { fileId: result.fileId }
                      : {}),
                  },
                });
              });
          } catch {
            /* Each item retains its retryable error; successful siblings remain. */
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(3, jobs.length) }, worker));
    },
    [commitCarouselUpload, performUpload, setRecord],
  );

  const insertFiles = useCallback(
    async (files: File[], insertion: EditorMediaInsertion = {}) => {
      assertCurrent();
      const editor = optionsRef.current.getEditor();
      if (!editor || !files.length) return;
      const groups = groupEditorMediaFiles(files);
      if (insertion.asCarousel && groups.every((group) => group.type !== 'video')) {
        if (files.length > EDITOR_IMAGE_CAROUSEL_LIMIT)
          throw new Error(
            ui('editor.imageSliderLimit', { max: EDITOR_IMAGE_CAROUSEL_LIMIT }),
          );
        groups.splice(0, groups.length, { type: 'imageCarousel', files });
      }
      const jobs: Array<{
        file: File;
        blockId: string;
        itemId: string;
        carousel: boolean;
      }> = [];
      const blocks: PartialPostEditorBlock[] = groups.map((group) => {
        const id = crypto.randomUUID();
        if (group.type === 'imageCarousel') {
          const items = group.files.map((file) => {
            const itemId = crypto.randomUUID();
            jobs.push({ file, blockId: id, itemId, carousel: true });
            return { id: itemId, fileId: '', alt: file.name };
          });
          return {
            id,
            type: 'imageCarousel',
            props: { itemsJson: serializeCarouselItems(items) },
          };
        }
        jobs.push({ file: group.files[0], blockId: id, itemId: id, carousel: false });
        return {
          id,
          type: group.type,
          props: { name: group.files[0].name, url: '', showPreview: true },
        };
      });
      const anchor = insertion.blockId ?? editor.getTextCursorPosition().block.id;
      editor.insertBlocks(blocks, anchor, insertion.placement ?? 'after');
      for (const job of jobs) register(job.file, job.blockId, job.itemId);
      await runJobs(jobs);
    },
    [assertCurrent, register, runJobs, ui],
  );

  const appendFiles = useCallback(
    async (blockId: string, files: File[]) => {
      assertCurrent();
      const editor = optionsRef.current.getEditor();
      const block = editor?.getBlock(blockId);
      if (block?.type !== 'imageCarousel' || !files.length) return;
      if (files.some((file) => validatePostMediaFile(file) !== 'image'))
        throw new Error(ui('editor.chooseAnImageForYourPost_c2911'));
      const items = parseCarouselItems(block.props.itemsJson);
      if (items.length + files.length > EDITOR_IMAGE_CAROUSEL_LIMIT)
        throw new Error(
          ui('editor.imageSliderLimit', { max: EDITOR_IMAGE_CAROUSEL_LIMIT }),
        );
      const jobs = files.map((file) => ({
        file,
        blockId,
        itemId: crypto.randomUUID(),
        carousel: true,
      }));
      editor.updateBlock(blockId, {
        props: {
          itemsJson: serializeCarouselItems([
            ...items,
            ...jobs.map((job) => ({ id: job.itemId, fileId: '', alt: job.file.name })),
          ]),
        },
      });
      for (const job of jobs) register(job.file, job.blockId, job.itemId);
      await runJobs(jobs);
    },
    [assertCurrent, register, runJobs, ui],
  );

  const retryUpload = useCallback(
    async (blockId: string, itemId: string) => {
      const entry = records.current.get(uploadKey(blockId, itemId));
      if (!entry || entry.status === 'uploading') return;
      setRecord(blockId, itemId, { status: 'queued' });
      await runJobs([
        {
          file: entry.file,
          blockId,
          itemId,
          carousel:
            optionsRef.current.getEditor()?.getBlock(blockId)?.type === 'imageCarousel',
        },
      ]);
    },
    [runJobs, setRecord],
  );

  const removeItem = useCallback(
    (blockId: string, itemId: string) => {
      const editor = optionsRef.current.getEditor();
      const block = editor?.getBlock(blockId);
      if (block?.type !== 'imageCarousel') return;
      requests.current.get(uploadKey(blockId, itemId))?.controller.abort();
      const items = parseCarouselItems(block.props.itemsJson).filter(
        (item) => item.id !== itemId,
      );
      if (items.length)
        editor.updateBlock(blockId, {
          props: { itemsJson: serializeCarouselItems(items) },
        });
      else editor.removeBlocks([blockId]);
      setRecord(blockId, itemId, { status: 'failed', error: undefined });
      setError(null);
    },
    [setRecord],
  );

  const moveItem = useCallback((blockId: string, itemId: string, offset: -1 | 1) => {
    const editor = optionsRef.current.getEditor();
    const block = editor?.getBlock(blockId);
    if (block?.type === 'imageCarousel')
      editor.updateBlock(blockId, {
        props: {
          itemsJson: serializeCarouselItems(
            moveCarouselItem(parseCarouselItems(block.props.itemsJson), itemId, offset),
          ),
        },
      });
  }, []);

  const filesById: RenderFilesById = { ...options.initialFilesById, ...uploadedFiles };
  const resourcesRef = useRef(filesById);
  resourcesRef.current = filesById;
  const convertToCarousel = useCallback(
    (blockId: string) => {
      const editor = optionsRef.current.getEditor();
      const selected = editor?.getBlock(blockId);
      if (selected?.type !== 'image') return;
      const siblings = editor.document;
      const from = siblings.findIndex((block) => block.id === blockId);
      const selectedImages = [selected];
      // Adjacent image blocks combine without changing text/video or paywall boundaries.
      if (from >= 0)
        for (
          let i = from + 1;
          i < siblings.length && selectedImages.length < EDITOR_IMAGE_CAROUSEL_LIMIT;
          i++
        ) {
          if (siblings[i].type !== 'image') break;
          selectedImages.push(siblings[i] as typeof selected);
        }
      const items: ImageCarouselItem[] = selectedImages.map((block) => {
        const fileId =
          block.props.fileId ||
          (block.props.url
            ? Object.values(resourcesRef.current).find(
                (file) =>
                  resolveEditorFileUrl(file) === block.props.url ||
                  file.publicUrl === block.props.url,
              )?.id
            : undefined);
        if (!fileId) throw new Error(ui('editor.finishPhotoUploads'));
        let preservedCaption: ImageCarouselItem['caption'];
        if (block.props.captionJson) {
          try {
            preservedCaption = parseCarouselItems(
              serializeCarouselItems([
                { id: block.id, fileId, caption: JSON.parse(block.props.captionJson) },
              ]),
            )[0].caption;
          } catch {
            /* A corrupt clipboard caption falls back to the visible caption text. */
          }
        }
        const caption =
          preservedCaption &&
          carouselCaptionText(preservedCaption).trim() === block.props.caption.trim()
            ? preservedCaption
            : block.props.caption
              ? [{ type: 'text' as const, text: block.props.caption }]
              : undefined;
        return {
          id: block.id,
          fileId,
          alt: block.props.name,
          ...(caption ? { caption } : {}),
        };
      });
      editor.replaceBlocks(selectedImages, [
        {
          id: blockId,
          type: 'imageCarousel',
          props: {
            itemsJson: serializeCarouselItems(items),
            textAlignment: selected.props.textAlignment,
            align: selected.props.align,
            ...(selected.props.previewWidth
              ? { previewWidth: selected.props.previewWidth }
              : {}),
          },
        },
      ]);
    },
    [ui],
  );

  const separateImages = useCallback(
    (blockId: string) => {
      const editor = optionsRef.current.getEditor();
      const block = editor?.getBlock(blockId);
      if (block?.type !== 'imageCarousel') return;
      const items = parseCarouselItems(block.props.itemsJson);
      if (items.some((item) => !item.fileId))
        throw new Error(ui('editor.finishPhotoUploads'));
      editor.replaceBlocks(
        [blockId],
        items.map((item) => ({
          id: item.id,
          type: 'image',
          props: {
            fileId: item.fileId,
            nsfwBlocked: resolvePostImage(resourcesRef.current[item.fileId])
              .isNsfwBlocked,
            blurhash: resolvePostImage(resourcesRef.current[item.fileId]).blurhash ?? '',
            url: resolveEditorFileUrl(resourcesRef.current[item.fileId]),
            name: item.alt ?? '',
            caption: carouselCaptionText(item.caption),
            captionJson: item.caption ? JSON.stringify(item.caption) : '',
            textAlignment: block.props.textAlignment,
            align: block.props.align,
            ...(block.props.previewWidth
              ? { previewWidth: block.props.previewWidth }
              : {}),
          },
        })),
      );
    },
    [ui],
  );

  const refreshFile = useCallback(
    async (_fileId: string) => {
      assertCurrent();
      const postId = optionsRef.current.getPostId?.();
      if (!postId) return;
      const files = await client.fetchQuery({
        queryKey: ['editor-media-resources', mountedIdentity.generation, postId],
        queryFn: async ({ signal }) => {
          if (optionsRef.current.fetchFiles)
            return optionsRef.current.fetchFiles(postId, signal);
          const result = await webSessionGet<{ filesById: RenderFilesById }>(
            `/api/posts/${encodeURIComponent(postId)}`,
            { credentials: 'include', cache: 'no-store', signal },
          );
          if (!result.ok || !result.data?.filesById)
            throw new Error(
              ui('editor.weCouldnTLoadTheAttachmentsEditingHasStoppedTo_cb1e6'),
            );
          return result.data.filesById;
        },
        staleTime: 30_000,
        gcTime: 60_000,
        retry: false,
      });
      assertCurrent();
      if (mounted.current) {
        setUploadedFiles((previous) => ({ ...previous, ...files }));
        const editor = optionsRef.current.getEditor();
        if (editor) {
          const visit = (blocks: PostEditorInstance['document']) => {
            for (const block of blocks) {
              if (block.type === 'image' && files[block.props.fileId]) {
                const meta = resolvePostImage(files[block.props.fileId]);
                if (meta.isNsfwBlocked && (!block.props.nsfwBlocked || block.props.url))
                  editor.updateBlock(block.id, {
                    props: { url: '', nsfwBlocked: true, blurhash: meta.blurhash ?? '' },
                  });
              }
              visit(block.children);
            }
          };
          editor.transact((tr) => {
            tr.setMeta('addToHistory', false);
            visit(editor.document);
          });
        }
      }
    },
    [assertCurrent, client, mountedIdentity.generation, ui],
  );

  const bindEditor = useCallback(
    (editor: PostEditorInstance) => {
      const knownCarouselIds = new Set<string>();
      const remember = (blocks: PostEditorInstance['document']) => {
        for (const block of blocks) {
          if (block.type === 'imageCarousel') knownCarouselIds.add(block.id);
          remember(block.children);
        }
      };
      remember(editor.document);
      let correcting = false;
      return editor.onChange(() => {
        if (correcting) return;
        try {
          const updates = findDuplicateCarouselItemUpdates(
            editor.document,
            knownCarouselIds,
          );
          if (updates.length) {
            correcting = true;
            editor.transact((tr) => {
              tr.setMeta('addToHistory', false);
              for (const update of updates)
                editor.updateBlock(update.blockId, {
                  props: { itemsJson: serializeCarouselItems(update.items) },
                });
            });
            correcting = false;
          }
          remember(editor.document);
        } catch {
          correcting = false; /* Invalid clipboard props are blocked by document validation. */
        }

        for (const [key, request] of requests.current) {
          const record = records.current.get(key);
          if (
            record &&
            !isTargetPresent(
              editor,
              record.blockId,
              record.itemId,
              validatePostMediaFile(record.file),
            )
          )
            request.controller.abort();
        }
        for (const record of records.current.values()) {
          const block = editor.getBlock(record.blockId);
          if (
            record.result &&
            (block?.type === 'image' || block?.type === 'video') &&
            block.id === record.itemId &&
            !block.props.url &&
            !(block.type === 'image' && block.props.nsfwBlocked)
          )
            editor.transact((tr) => {
              tr.setMeta('addToHistory', false);
              editor.updateBlock(block.id, {
                props: {
                  url: record.result!.url,
                  ...(block.type === 'image' ? { fileId: record.result!.fileId } : {}),
                },
              });
            });
          if (
            block?.type === 'imageCarousel' &&
            record.result &&
            isTargetPresent(editor, block.id, record.itemId, 'image') &&
            parseCarouselItems(block.props.itemsJson).some(
              (item) => item.id === record.itemId && !item.fileId,
            )
          )
            commitCarouselUpload(editor, record.blockId, record.itemId, record.result);
        }
      });
    },
    [commitCarouselUpload],
  );

  return {
    uploadFile,
    insertFiles,
    appendFiles,
    retryUpload,
    removeItem,
    moveItem,
    convertToCarousel,
    separateImages,
    bindEditor,
    refreshFile,
    filesById,
    uploads,
    isProcessing,
    error,
  };
}
