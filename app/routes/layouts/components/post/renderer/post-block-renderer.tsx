import { PostCodeBlock } from './components/post-code-block';
import { PostDividerBlock } from './components/post-divider-block';
import { PostEmbedBlock } from './components/post-embed-block';
import { PostHeadingBlock } from './components/post-heading-block';
import { PostHtmlBlock } from './components/post-html-block';
import { PostImageBlock } from './components/post-image-block';
import { PostListBlock } from './components/post-list-block';
import { PostParagraphBlock } from './components/post-paragraph-block';
import { PostPaywallBlock } from './components/post-paywall-block';
import { PostQuoteBlock } from './components/post-quote-block';
import { PostTableBlock } from './components/post-table-block';
import { PostVideoBlock } from './components/post-video-block';
import type { PostBlockRendererProps } from './types/post-renderer.types';

export function PostBlockRenderer({
  block,
  filesById,
  codeHtmlsById,
  paywallsByKey,
  lockedPaywallsByKey,
  imageMaxHeight,
  clampEnabled,
  clampTableMaxHeight,
  clampCodeMaxHeight,
  onImageFullscreen,
  onRefreshFile,
  className,
  paidPreviewClassName,
}: PostBlockRendererProps) {
  switch (block.type) {
    case 'paragraph':
      return <PostParagraphBlock block={block} className={className} />;

    case 'heading':
      return <PostHeadingBlock block={block} className={className} />;

    case 'quote':
      return <PostQuoteBlock block={block} className={className} />;

    case 'code':
      return (
        <PostCodeBlock
          block={block}
          className={className}
          codeHtmlsById={codeHtmlsById}
          clampEnabled={clampEnabled}
          clampMaxHeight={clampCodeMaxHeight}
        />
      );

    case 'divider':
      return <PostDividerBlock className={className} />;

    case 'list':
      return <PostListBlock block={block} className={className} />;

    case 'table':
      return (
        <PostTableBlock
          block={block}
          className={className}
          clampEnabled={clampEnabled}
          clampMaxHeight={clampTableMaxHeight}
        />
      );

    case 'html':
      return <PostHtmlBlock block={block} className={className} />;

    case 'embed':
      return <PostEmbedBlock block={block} className={className} />;

    case 'image':
      return (
        <PostImageBlock
          block={block}
          filesById={filesById}
          maxHeight={imageMaxHeight}
          fitWithinMaxHeight={true}
          onImageFullscreen={onImageFullscreen}
          onRefreshFile={onRefreshFile}
          className={className}
        />
      );

    case 'video':
      return <PostVideoBlock block={block} filesById={filesById} className={className} />;

    case 'paywall':
      return (
        <PostPaywallBlock
          paywallBlock={block}
          paywall={paywallsByKey?.[block.key]}
          lockedPaywall={lockedPaywallsByKey?.[block.key]}
          filesById={filesById}
          className={className}
          paidPreviewClassName={paidPreviewClassName}
        />
      );

    default:
      return null;
  }
}
