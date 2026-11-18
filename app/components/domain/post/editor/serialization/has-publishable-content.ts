import { normalizeCryptoTickerIdentity } from '~/common/utils/crypto-ticker';
import { parseGoogleWorkspaceUrl } from '~/common/utils/google-workspace-url';
import { parseInstagramPostUrl } from '~/common/utils/instagram-post-url';
import { parseNotionUrl } from '~/common/utils/notion-url';
import { parseThreadsPostUrl } from '~/common/utils/threads-post-url';
import { parseXPostUrl } from '~/common/utils/x-post-url';
import { parseYouTubeUrl } from '~/common/utils/youtube-url';
import { normalizePaidServiceReference } from '~/lib/paid-services/paths';

import { parseCarouselItems } from '../media/image-carousel-editor-utils';
import type { PostEditorInstance } from '../schema/post-editor-schema';

export function hasPublishableContent(blocks: PostEditorInstance['document']): boolean {
  return blocks.some((block) => {
    if (block.type === 'imageCarousel') {
      try {
        return parseCarouselItems(block.props.itemsJson).some((item) => !!item.fileId);
      } catch {
        return false;
      }
    }
    if (block.type === 'image') return Boolean(block.props.fileId || block.props.url);
    if (block.type === 'video') return Boolean(block.props.url);
    if (block.type === 'paidService')
      return Boolean(normalizePaidServiceReference(block.props));
    if (block.type === 'cryptoTicker')
      return Boolean(normalizeCryptoTickerIdentity(block.props));
    if (block.type === 'notionEmbed') return Boolean(parseNotionUrl(block.props.url));
    if (block.type === 'googleWorkspaceEmbed')
      return Boolean(parseGoogleWorkspaceUrl(block.props.url));
    if (block.type === 'instagramEmbed')
      return Boolean(parseInstagramPostUrl(block.props.url));
    if (block.type === 'threadsEmbed')
      return Boolean(parseThreadsPostUrl(block.props.url));
    if (block.type === 'xEmbed') return Boolean(parseXPostUrl(block.props.url));
    if (block.type === 'youtubeEmbed') return Boolean(parseYouTubeUrl(block.props.url));
    if (block.type === 'linkPreview') return Boolean(block.props.url);
    if (
      Array.isArray(block.content) &&
      block.content.some((item) => ('text' in item ? item.text.trim().length > 0 : true))
    )
      return true;
    if (block.type === 'table')
      return block.content.rows.some((row) =>
        row.cells.some((cell) =>
          Array.isArray(cell)
            ? cell.some((item) => 'text' in item && item.text.trim())
            : cell.content.some((item) => 'text' in item && item.text.trim()),
        ),
      );
    return block.children.length > 0 && hasPublishableContent(block.children);
  });
}
