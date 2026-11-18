import type { InlineNode } from '~/common/types/post-blocks-v1.types';
import { PaidServiceWidget } from '~/components/domain/paid-services/service-widget';
import { CryptoTicker } from '~/components/ui/patterns/crypto-ticker';
import { useUiTranslation } from '~/lib/i18n';

import { PostCodeBlock } from './components/post-code-block';
import { PostDividerBlock } from './components/post-divider-block';
import { PostEmbedBlock } from './components/post-embed-block';
import { PostHeadingBlock } from './components/post-heading-block';
import { PostHtmlBlock } from './components/post-html-block';
import { PostImageBlock } from './components/post-image-block';
import { PostImageCarouselBlock } from './components/post-image-carousel-block';
import { PostLinkPreviewBlock } from './components/post-link-preview-block';
import { PostListBlock } from './components/post-list-block';
import { PostParagraphBlock } from './components/post-paragraph-block';
import { PostPaywallBoundary } from './components/post-paywall-boundary';
import { PostQuoteBlock } from './components/post-quote-block';
import { PostTableBlock } from './components/post-table-block';
import { PostVideoBlock } from './components/post-video-block';
import { PostWidgetPreview } from './components/post-widget-preview';
import type { PostBlockRendererProps } from './types/post-renderer.types';
import { resolveEffectiveI18nLocale } from './utils/post-document-i18n';
import { isPostExternalWidget } from './utils/post-external-widget';
import { useResolveInlineI18n } from './utils/post-inline-i18n';

const EMPTY_INLINE_NODES: InlineNode[] = [];
const FEED_IMAGE_MAX_HEIGHT = 480;

export function PostBlockRenderer({
  block,
  assets,
  media,
  translation,
  presentation,
  paywall,
  className,
  clip,
  socialPreview,
  onSocialPreviewStateChange,
  measurement = false,
  isFirstDocumentBlock = false,
}: PostBlockRendererProps) {
  const ui = useUiTranslation();
  const { filesById, codeHtmlsById, linkPreviewsById } = assets ?? {};
  const {
    maxHeight: imageMaxHeight,
    linkPreviewMaxHeight: linkPreviewImageMaxHeight,
    onImageFullscreen,
    onRefreshFile,
  } = media ?? {};
  const { byBlockId: i18nByBlockId, locale: i18nLocale, postLang } = translation ?? {};
  const userPostsType = measurement ? 'none' : (presentation?.mentionMode ?? 'link');
  const headingSize = presentation?.variant === 'feed' ? 'feed' : 'normal';
  const effectiveI18nLocale = resolveEffectiveI18nLocale({ postLang, i18nLocale });
  const contentNodes =
    block.type === 'paragraph' || block.type === 'heading' || block.type === 'quote'
      ? block.content
      : EMPTY_INLINE_NODES;
  const captionNodes =
    block.type === 'image' || block.type === 'video'
      ? (block.caption ?? EMPTY_INLINE_NODES)
      : EMPTY_INLINE_NODES;
  const contentI18n = useResolveInlineI18n({
    i18nByBlockId,
    blockId: block.id,
    key: 'content',
    locale: effectiveI18nLocale,
    sourceNodes: contentNodes,
  });
  const captionI18n = useResolveInlineI18n({
    i18nByBlockId,
    blockId: block.id,
    key: 'caption',
    locale: effectiveI18nLocale,
    sourceNodes: captionNodes,
  });

  switch (block.type) {
    case 'paidService':
      return (
        <PaidServiceWidget
          serviceId={block.serviceId}
          planId={block.planId}
          measurement={measurement}
        />
      );
    case 'cryptoTicker':
      return (
        <CryptoTicker
          assetSlug={block.assetSlug}
          symbol={block.symbol}
          mode={presentation?.variant === 'feed' ? 'feed' : 'detail'}
          measurement={measurement}
          className={className}
        />
      );
    case 'paragraph':
      return (
        <PostParagraphBlock
          block={block}
          className={className}
          {...contentI18n}
          userPostsType={userPostsType}
        />
      );

    case 'heading':
      return (
        <PostHeadingBlock
          block={block}
          className={className}
          {...contentI18n}
          userPostsType={userPostsType}
          isFirstDocumentBlock={isFirstDocumentBlock}
          size={headingSize}
          measurement={measurement}
          visual={presentation?.headingMode === 'visual'}
        />
      );

    case 'quote':
      return (
        <PostQuoteBlock
          block={block}
          className={className}
          {...contentI18n}
          userPostsType={userPostsType}
        />
      );

    case 'code':
      return (
        <PostCodeBlock
          block={block}
          className={className}
          codeHtmlsById={codeHtmlsById}
          highlight={presentation?.codeHighlight !== 'plain'}
          clip={clip}
          measurement={measurement}
        />
      );

    case 'divider':
      return <PostDividerBlock className={className} />;

    case 'list':
      return (
        <PostListBlock
          block={block}
          className={className}
          i18nByBlockId={i18nByBlockId}
          i18nLocale={effectiveI18nLocale}
          userPostsType={userPostsType}
        />
      );

    case 'table':
      return (
        <PostTableBlock
          block={block}
          measurement={measurement}
          className={className}
          clip={clip}
          i18nByBlockId={i18nByBlockId}
          i18nLocale={effectiveI18nLocale}
          userPostsType={userPostsType}
        />
      );

    case 'html':
      return <PostHtmlBlock block={block} className={className} />;

    case 'embed':
      return (
        <PostWidgetPreview
          to={
            presentation?.variant === 'feed' &&
            !measurement &&
            isPostExternalWidget(block, linkPreviewsById)
              ? presentation.feedEmbedLinkTo
              : undefined
          }
        >
          <PostEmbedBlock
            block={block}
            className={className}
            documentContext={presentation?.variant === 'feed' ? 'preview' : 'detail'}
            socialPreview={measurement ? undefined : socialPreview}
            onSocialPreviewStateChange={
              measurement ? undefined : onSocialPreviewStateChange
            }
          />
        </PostWidgetPreview>
      );

    case 'linkPreview':
      return (
        <PostWidgetPreview
          to={
            presentation?.variant === 'feed' &&
            !measurement &&
            isPostExternalWidget(block, linkPreviewsById)
              ? presentation.feedEmbedLinkTo
              : undefined
          }
        >
          <PostLinkPreviewBlock
            block={block}
            className={className}
            imageMaxHeight={linkPreviewImageMaxHeight}
            linkPreviewsById={linkPreviewsById}
            documentContext={presentation?.variant === 'feed' ? 'preview' : 'detail'}
            socialPreview={measurement ? undefined : socialPreview}
            onSocialPreviewStateChange={
              measurement ? undefined : onSocialPreviewStateChange
            }
          />
        </PostWidgetPreview>
      );

    case 'image':
      return (
        <PostImageBlock
          block={block}
          filesById={filesById}
          maxHeight={
            imageMaxHeight ??
            (presentation?.variant === 'feed' ? FEED_IMAGE_MAX_HEIGHT : undefined)
          }
          fitWithinMaxHeight={true}
          onImageFullscreen={onImageFullscreen}
          onRefreshFile={onRefreshFile}
          className={className}
          captionLocalizedNodes={captionI18n.localizedNodes}
          captionPlainText={captionI18n.plainText}
          userPostsType={userPostsType}
        />
      );

    case 'imageCarousel':
      return (
        <PostImageCarouselBlock
          showPagination={false}
          block={block}
          filesById={filesById}
          maxHeight={imageMaxHeight}
          fitWithinMaxHeight={true}
          onImageFullscreen={onImageFullscreen}
          onRefreshFile={onRefreshFile}
          className={className}
          i18nByBlockId={i18nByBlockId}
          i18nLocale={effectiveI18nLocale}
          userPostsType={userPostsType}
        />
      );

    case 'video':
      return (
        <PostVideoBlock
          block={block}
          filesById={filesById}
          maxHeight={imageMaxHeight}
          fitWithinMaxHeight={true}
          onRefreshFile={onRefreshFile}
          className={className}
          captionLocalizedNodes={captionI18n.localizedNodes}
          captionPlainText={captionI18n.plainText}
          userPostsType={userPostsType}
        />
      );

    case 'paywall':
      return (
        <PostPaywallBoundary
          paywallBlock={block}
          paywall={paywall?.byKey?.[block.key]}
          lockedPaywall={paywall?.lockedByKey?.[block.key]}
          filesById={filesById}
          className={className}
          presentation={presentation?.variant ?? 'article'}
          hoverPreview={!measurement}
          paidPreviewClassName={paywall?.previewClassName}
        />
      );

    default: {
      const unsupported: never = block;
      void unsupported;
      return (
        <p className="text-sm text-muted-foreground">
          {ui('posts.thisContentIsnTSupported_129d0')}
        </p>
      );
    }
  }
}
