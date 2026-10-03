import { parseGoogleFormsShareUrl } from '~/common/utils/google-workspace-url';
import { parseThreadsShareUrl } from '~/common/utils/threads-post-url';
import { fetchLinkPreviewMetadata } from '~/lib/api/posts/link-preview.api';
import { uiText } from '~/lib/i18n';

import {
  createPendingLinkPreviewProps,
  extractUrlOnlyFromParagraph,
  mapApiResultToBlockProps,
} from '../../renderer/utils/link-preview-utils';
import type { PostEditorInstance } from '../schema/post-editor-schema';
import {
  createGoogleWorkspaceEmbedProps,
  createPlainGoogleWorkspaceLink,
  googleWorkspaceAwarePreviewDedupKey,
  googleWorkspacePropsFromParagraph,
  googleWorkspacePropsFromShareMetadata,
  googleWorkspaceUrlFromParagraph,
} from './google-workspace-embed-utils';
import {
  createInstagramEmbedProps,
  instagramPropsFromParagraph,
} from './instagram-embed-utils';
import {
  createPlainThreadsLink,
  createThreadsEmbedProps,
  threadsPropsFromParagraph,
  threadsPropsFromShareMetadata,
  threadsUrlFromParagraph,
} from './threads-embed-utils';
import { createXEmbedProps, xPropsFromParagraph } from './x-embed-utils';
import { createYouTubeEmbedProps } from './youtube-embed-utils';

type EditorBlock = PostEditorInstance['document'][number];
type Attempt = { url: string; controller: AbortController };

/** Own asynchronous lookup lifetime separately from the React subscription. */
export function createPostEditorLinkPreviewController(
  editor: PostEditorInstance,
  fetchMetadata = fetchLinkPreviewMetadata,
) {
  let disposed = false;
  const pending = new Map<string, Attempt>();
  const failed = new Set<string>();
  const isCurrent = (id: string, attempt: Attempt) => {
    if (
      disposed ||
      !editor.isEditable ||
      attempt.controller.signal.aborted ||
      pending.get(id) !== attempt
    )
      return false;
    const block = editor.getBlock(id);
    return (
      block?.type === 'linkPreview' &&
      block.props.url === attempt.url &&
      block.props.status === 'pending'
    );
  };
  // Cancel on the actual document change, rather than waiting for the debounce.
  // Undo followed by Redo must not revive a lookup from the previous document.
  const cancelInvalid = () => {
    for (const [id, attempt] of pending) {
      if (!isCurrent(id, attempt)) {
        attempt.controller.abort();
        pending.delete(id);
      }
    }
  };
  const lookup = (block: EditorBlock, url: string, original?: EditorBlock) => {
    const key = `${block.id}:${googleWorkspaceAwarePreviewDedupKey(url)}`;
    if (pending.has(block.id) || failed.has(key)) return;
    const attempt = { url, controller: new AbortController() };
    pending.set(block.id, attempt);
    const restore = () => {
      if (!isCurrent(block.id, attempt)) return;
      failed.add(key);
      if (original) editor.replaceBlocks([block.id], [original]);
      else
        editor.updateBlock(block.id, {
          ...(parseGoogleFormsShareUrl(url)
            ? createPlainGoogleWorkspaceLink(
                url,
                uiText('googleWorkspaceEmbed.openOriginal'),
              )
            : createPlainThreadsLink(url, uiText('threadsEmbed.viewOnThreads'))),
        });
    };
    void fetchMetadata(url, attempt.controller.signal)
      .then((response) => {
        if (!isCurrent(block.id, attempt)) return;
        if (!response.ok || !response.data?.id) {
          restore();
          return;
        }
        const workspace = googleWorkspacePropsFromShareMetadata(url, response.data);
        if (workspace) {
          editor.updateBlock(block.id, {
            type: 'googleWorkspaceEmbed',
            props: { ...block.props, ...workspace },
          });
          return;
        }
        if (parseGoogleFormsShareUrl(url)) {
          restore();
          return;
        }
        const threads = threadsPropsFromShareMetadata(url, response.data);
        if (threads) {
          editor.updateBlock(block.id, {
            type: 'threadsEmbed',
            props: { ...block.props, ...threads },
          });
          return;
        }
        if (parseThreadsShareUrl(url)) {
          restore();
          return;
        }
        editor.updateBlock(block.id, {
          type: 'linkPreview',
          props: mapApiResultToBlockProps(response.data),
        });
      })
      .catch(restore)
      .finally(() => {
        if (pending.get(block.id) === attempt) pending.delete(block.id);
      });
  };
  const scan = () => {
    cancelInvalid();
    if (disposed || !editor.isEditable) return;
    const currentId = editor.getTextCursorPosition().block.id;
    const existing = new Set<string>();
    editor.forEachBlock((block) => {
      if (
        block.type === 'linkPreview' ||
        block.type === 'youtubeEmbed' ||
        block.type === 'xEmbed' ||
        block.type === 'threadsEmbed' ||
        block.type === 'instagramEmbed' ||
        block.type === 'googleWorkspaceEmbed'
      )
        existing.add(googleWorkspaceAwarePreviewDedupKey(block.props.url));
      return true;
    });
    editor.forEachBlock((block) => {
      const parent = editor.getParentBlock(block.id);
      if (parent && parent.type !== 'paywall') return true;
      if (block.type === 'linkPreview') {
        const workspace = createGoogleWorkspaceEmbedProps(
          block.props.url,
          block.props.title,
        );
        if (workspace) {
          editor.updateBlock(block.id, {
            type: 'googleWorkspaceEmbed',
            props: { ...block.props, ...workspace },
          });
          return true;
        }
      }
      if (
        block.type === 'linkPreview' &&
        (parseThreadsShareUrl(block.props.url) ||
          parseGoogleFormsShareUrl(block.props.url))
      ) {
        const key = `${block.id}:${googleWorkspaceAwarePreviewDedupKey(block.props.url)}`;
        if (pending.has(block.id) || failed.has(key)) return true;
        // Reopened legacy share cards and pasted shares use the same lookup.
        if (block.props.status !== 'pending')
          editor.updateBlock(block.id, { props: { status: 'pending' } });
        lookup(block, block.props.url);
        return true;
      }
      if (block.id === currentId || block.type !== 'paragraph') return true;
      const url = extractUrlOnlyFromParagraph(block);
      if (!url) return true;
      const workspace = googleWorkspacePropsFromParagraph(block);
      const instagram = instagramPropsFromParagraph(block);
      const x = xPropsFromParagraph(block);
      const threads = threadsPropsFromParagraph(block);
      // Preserve code-styled widget URLs, including unresolved share links.
      if (
        (!googleWorkspaceUrlFromParagraph(block) &&
          (createGoogleWorkspaceEmbedProps(url) || parseGoogleFormsShareUrl(url))) ||
        (!instagram && createInstagramEmbedProps(url)) ||
        (!x && createXEmbedProps(url)) ||
        (!threadsUrlFromParagraph(block) &&
          (createThreadsEmbedProps(url) || parseThreadsShareUrl(url)))
      )
        return true;
      const key = googleWorkspaceAwarePreviewDedupKey(url);
      if (existing.has(key) || pending.has(block.id) || failed.has(`${block.id}:${key}`))
        return true;
      existing.add(key);
      if (workspace) {
        editor.replaceBlocks(
          [block.id],
          [
            {
              id: block.id,
              type: 'googleWorkspaceEmbed',
              props: { ...block.props, ...workspace },
            },
          ],
        );
        return true;
      }
      const youtube = createYouTubeEmbedProps(url);
      if (youtube) {
        editor.replaceBlocks(
          [block.id],
          [{ id: block.id, type: 'youtubeEmbed', props: { ...block.props, ...youtube } }],
        );
        return true;
      }
      if (x) {
        editor.replaceBlocks(
          [block.id],
          [{ id: block.id, type: 'xEmbed', props: { ...block.props, ...x } }],
        );
        return true;
      }
      if (threads) {
        editor.replaceBlocks(
          [block.id],
          [{ id: block.id, type: 'threadsEmbed', props: { ...block.props, ...threads } }],
        );
        return true;
      }
      if (instagram) {
        editor.replaceBlocks(
          [block.id],
          [
            {
              id: block.id,
              type: 'instagramEmbed',
              props: { ...block.props, ...instagram },
            },
          ],
        );
        return true;
      }
      const next = editor.updateBlock(block.id, {
        type: 'linkPreview',
        props: createPendingLinkPreviewProps(url),
      });
      lookup(next, url, block);
      return true;
    });
  };
  return {
    scan,
    cancelInvalid,
    dispose() {
      disposed = true;
      for (const attempt of pending.values()) attempt.controller.abort();
      pending.clear();
    },
  };
}
