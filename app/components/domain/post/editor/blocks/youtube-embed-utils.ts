import { parseYouTubeUrl } from '~/common/utils/youtube-url';

import { extractUrlOnlyFromParagraph } from '../../renderer/utils/link-preview-utils';
import type { PostEditorInstance } from '../schema/post-editor-schema';

export type YouTubeEditorProps = {
  url: string;
  title: string;
  videoId: string;
  startSeconds: number;
};

export function createYouTubeEmbedProps(
  value: string,
  title = '',
): YouTubeEditorProps | undefined {
  const video = parseYouTubeUrl(value);
  return video
    ? {
        url: video.url,
        title,
        videoId: video.videoId,
        startSeconds: video.startSeconds ?? 0,
      }
    : undefined;
}

export function youTubePropsFromParagraph(
  block: Parameters<typeof extractUrlOnlyFromParagraph>[0],
): YouTubeEditorProps | undefined {
  const url = extractUrlOnlyFromParagraph(block);
  return url ? createYouTubeEmbedProps(url) : undefined;
}

/** A descriptive label keeps an explicitly restored ordinary link from auto-embedding. */
export function createPlainYouTubeLink(url: string, label: string) {
  return {
    type: 'paragraph' as const,
    content: [{ type: 'link' as const, href: url, content: label }],
    children: [],
  };
}

/** Only replace an empty paragraph; selections and surrounding prose use normal paste. */
export function insertYouTubeEmbedFromPaste(
  editor: PostEditorInstance,
  value: string,
): boolean {
  const props = createYouTubeEmbedProps(value);
  if (!props || !editor.isEditable || editor.getSelectedText()) return false;
  const anchor = editor.getTextCursorPosition().block;
  if (anchor.type !== 'paragraph' || anchor.content.length || anchor.children.length)
    return false;
  const parent = editor.getParentBlock(anchor.id);
  if (parent && parent.type !== 'paywall') return false;
  editor.transact(() => {
    const inserted = editor.updateBlock(anchor.id, {
      type: 'youtubeEmbed',
      props: { ...anchor.props, ...props },
    });
    const next = editor.insertBlocks([{ type: 'paragraph' }], inserted, 'after')[0];
    editor.setTextCursorPosition(next, 'start');
  });
  editor.focus();
  return true;
}
