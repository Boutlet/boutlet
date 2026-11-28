import type { PostEditorInstance } from '../schema/post-editor-schema';
import { insertGoogleWorkspaceEmbedFromPaste } from './google-workspace-embed-utils';
import { insertInstagramEmbedFromPaste } from './instagram-embed-utils';
import { insertLinkPreviewFromPaste } from './link-preview-paste';
import { insertNotionEmbedFromPaste } from './notion-embed-utils';
import { insertThreadsEmbedFromPaste } from './threads-embed-utils';
import { insertXEmbedFromPaste } from './x-embed-utils';
import { insertYouTubeEmbedFromPaste } from './youtube-embed-utils';

/** The editor keeps provider embeds ahead of ordinary link cards. */
export function insertPostEditorBlockFromPaste(
  editor: PostEditorInstance,
  text: string,
): boolean {
  return (
    insertYouTubeEmbedFromPaste(editor, text) ||
    insertXEmbedFromPaste(editor, text) ||
    insertThreadsEmbedFromPaste(editor, text) ||
    insertInstagramEmbedFromPaste(editor, text) ||
    insertGoogleWorkspaceEmbedFromPaste(editor, text) ||
    insertNotionEmbedFromPaste(editor, text) ||
    insertLinkPreviewFromPaste(editor, text)
  );
}
