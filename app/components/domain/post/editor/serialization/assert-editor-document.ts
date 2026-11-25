import { normalizeCryptoTickerIdentity } from '~/common/utils/crypto-ticker';
import { parseGoogleWorkspaceUrl } from '~/common/utils/google-workspace-url';
import { parseInstagramPostUrl } from '~/common/utils/instagram-post-url';
import { parseNotionUrl } from '~/common/utils/notion-url';
import { parseThreadsPostUrl } from '~/common/utils/threads-post-url';
import { parseXPostUrl } from '~/common/utils/x-post-url';
import { parseYouTubeUrl } from '~/common/utils/youtube-url';
import { uiText } from '~/lib/i18n';
import { normalizePaidServiceReference } from '~/lib/paid-services/paths';

import { parseCarouselItems } from '../media/image-carousel-editor-utils';
import { assertPaywallDocument } from '../paywall/paywall-document';
import type { PostEditorInstance } from '../schema/post-editor-schema';

// The current Server contract flattens root blocks and only keeps same-kind nested lists.
// Reject shapes it cannot round-trip rather than let a successful save discard content.
export function assertEditorDocumentSupported(document: PostEditorInstance['document']) {
  // Validate the complete tree before autosave; a nested or duplicate paywall can
  // otherwise hide content or overwrite another section's purchased identity.
  assertPaywallDocument(document);
  const visit = (blocks: PostEditorInstance['document'], parentType?: string) => {
    for (const block of blocks) {
      if (parentType && parentType !== 'paywall' && block.type !== parentType)
        throw new Error(uiText('editor.onlyListsOfTheSameTypeCanBeNestedMove_b1e9d'));
      if (
        block.children.length &&
        block.type !== 'paywall' &&
        !['bulletListItem', 'numberedListItem', 'checkListItem'].includes(block.type)
      )
        throw new Error(uiText('editor.blocksOtherThanListsCanTBeIndentedYet_88efd'));
      if (
        block.type === 'numberedListItem' &&
        block.props.start != null &&
        (!Number.isSafeInteger(block.props.start) ||
          Number(block.props.start) < 1 ||
          (parentType === 'numberedListItem' && Number(block.props.start) !== 1))
      )
        throw new Error(uiText('editor.pleaseStartYourListAt1_41ea8'));
      if (
        block.type === 'table' &&
        ((block.content.headerRows ?? 0) > 1 ||
          (block.content.headerCols &&
            !(block.content.headerRows === 1 && block.content.rows.length === 1)))
      )
        throw new Error(
          uiText('editor.tableHeadersCanTBeSavedYetPleaseChangeThem_58ec0'),
        );
      if (block.type === 'imageCarousel') {
        const items = parseCarouselItems(block.props.itemsJson);
        if (!items.length || items.some((item) => !item.fileId))
          throw new Error(uiText('editor.finishPhotoUploads'));
      }
      if (
        ((block.type === 'image' && !block.props.fileId) || block.type === 'video') &&
        !block.props.url
      )
        throw new Error(
          uiText('editor.finishUploadingOrRemoveTheEmptyImageAndVideoBlocks_9c040'),
        );
      if (block.type === 'paidService' && !normalizePaidServiceReference(block.props))
        throw new Error('Select an approved service');
      if (block.type === 'cryptoTicker' && !normalizeCryptoTickerIdentity(block.props))
        throw new Error(uiText('cryptoTicker.selectRequired'));
      if (block.type === 'notionEmbed' && !parseNotionUrl(block.props.url))
        throw new Error(uiText('notionEmbed.invalidLink'));
      if (
        block.type === 'googleWorkspaceEmbed' &&
        !parseGoogleWorkspaceUrl(block.props.url)
      )
        throw new Error(uiText('googleWorkspaceEmbed.invalidLink'));
      if (block.type === 'instagramEmbed' && !parseInstagramPostUrl(block.props.url))
        throw new Error(uiText('instagramEmbed.invalidLink'));
      if (block.type === 'threadsEmbed' && !parseThreadsPostUrl(block.props.url))
        throw new Error(uiText('threadsEmbed.invalidLink'));
      if (block.type === 'xEmbed' && !parseXPostUrl(block.props.url))
        throw new Error(uiText('xEmbed.invalidLink'));
      if (block.type === 'youtubeEmbed' && !parseYouTubeUrl(block.props.url))
        throw new Error(uiText('youtubeEmbed.invalidLink'));
      if (block.type === 'linkPreview' && !block.props.linkPreviewId)
        throw new Error(
          uiText('editor.yourLinkPreviewIsStillLoadingIfItFailedRemove_3f548'),
        );
      visit(block.children, block.type);
    }
  };
  visit(document);
}
