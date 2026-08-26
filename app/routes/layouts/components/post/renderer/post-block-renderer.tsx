import type { ReactNode } from 'react';

import type { InlineNode } from '~/common/types/post-blocks-v1.types';

import { PostCodeBlock } from './components/post-code-block';
import { PostDividerBlock } from './components/post-divider-block';
import { PostEmbedBlock } from './components/post-embed-block';
import { PostHeadingBlock } from './components/post-heading-block';
import { PostHtmlBlock } from './components/post-html-block';
import { PostImageBlock } from './components/post-image-block';
import { PostLinkPreviewBlock } from './components/post-link-preview-block';
import { PostListBlock } from './components/post-list-block';
import { PostParagraphBlock } from './components/post-paragraph-block';
import { PostPaywallBlock } from './components/post-paywall-block';
import { PostQuoteBlock } from './components/post-quote-block';
import { PostTableBlock } from './components/post-table-block';
import { PostVideoBlock } from './components/post-video-block';
import type { PostBlockRendererProps } from './types/post-renderer.types';
import { resolveEffectiveI18nLocale } from './utils/post-document-i18n';
import { type ResolvedInlineI18n, useResolvedInlineI18n } from './utils/post-inline-i18n';

const EMPTY_INLINE_NODES: InlineNode[] = [];

function PostInlineI18nResolver({
  i18nByBlockId,
  blockId,
  i18nKey,
  locale,
  sourceNodes,
  children,
}: {
  i18nByBlockId: PostBlockRendererProps['i18nByBlockId'];
  blockId: string;
  i18nKey: string;
  locale: PostBlockRendererProps['i18nLocale'];
  sourceNodes: InlineNode[];
  children: (resolved: ResolvedInlineI18n) => ReactNode;
}) {
  const resolved = useResolvedInlineI18n({
    i18nByBlockId,
    blockId,
    key: i18nKey,
    locale,
    sourceNodes,
  });

  return children(resolved);
}

export function PostBlockRenderer({
  block,
  filesById,
  codeHtmlsById,
  paywallsByKey,
  lockedPaywallsByKey,
  imageMaxHeight,
  linkPreviewImageMaxHeight,
  clampEnabled,
  clampTableMaxHeight,
  clampCodeMaxHeight,
  onImageFullscreen,
  onRefreshFile,
  className,
  paidPreviewClassName,
  i18nByBlockId,
  i18nLocale,
  postLang,
  userPostsType = 'link',
  isFirstDocumentBlock = false,
  headingSize = 'normal',
}: PostBlockRendererProps) {
  const effectiveI18nLocale = resolveEffectiveI18nLocale({ postLang, i18nLocale });

  const resolveInline = (
    key: string,
    sourceNodes: InlineNode[],
    children: (resolved: ResolvedInlineI18n) => ReactNode,
  ) => (
    <PostInlineI18nResolver
      i18nByBlockId={i18nByBlockId}
      blockId={block.id}
      i18nKey={key}
      locale={effectiveI18nLocale}
      sourceNodes={sourceNodes}
    >
      {children}
    </PostInlineI18nResolver>
  );

  switch (block.type) {
    case 'paragraph':
      return resolveInline('content', block.content, (resolved) => (
        <PostParagraphBlock
          block={block}
          className={className}
          {...resolved}
          userPostsType={userPostsType}
        />
      ));

    case 'heading':
      return resolveInline('content', block.content, (resolved) => (
        <PostHeadingBlock
          block={block}
          className={className}
          {...resolved}
          userPostsType={userPostsType}
          isFirstDocumentBlock={isFirstDocumentBlock}
          size={headingSize}
        />
      ));

    case 'quote':
      return resolveInline('content', block.content, (resolved) => (
        <PostQuoteBlock
          block={block}
          className={className}
          {...resolved}
          userPostsType={userPostsType}
        />
      ));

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
      return (
        <PostListBlock
          block={block}
          className={className}
          i18nByBlockId={i18nByBlockId}
          i18nLocale={effectiveI18nLocale}
        />
      );

    case 'table':
      return (
        <PostTableBlock
          block={block}
          className={className}
          clampEnabled={clampEnabled}
          clampMaxHeight={clampTableMaxHeight}
          i18nByBlockId={i18nByBlockId}
          i18nLocale={effectiveI18nLocale}
        />
      );

    case 'html':
      return <PostHtmlBlock block={block} className={className} />;

    case 'embed':
      return <PostEmbedBlock block={block} className={className} />;

    case 'linkPreview':
      return (
        <PostLinkPreviewBlock
          block={block}
          className={className}
          imageMaxHeight={linkPreviewImageMaxHeight}
        />
      );

    case 'image':
      return resolveInline('caption', block.caption ?? EMPTY_INLINE_NODES, (resolved) => (
        <PostImageBlock
          block={block}
          filesById={filesById}
          maxHeight={imageMaxHeight}
          fitWithinMaxHeight={true}
          onImageFullscreen={onImageFullscreen}
          onRefreshFile={onRefreshFile}
          className={className}
          captionLocalizedNodes={resolved.localizedNodes}
          captionPlainText={resolved.plainText}
        />
      ));

    case 'video':
      return resolveInline('caption', block.caption ?? EMPTY_INLINE_NODES, (resolved) => (
        <PostVideoBlock
          block={block}
          filesById={filesById}
          maxHeight={imageMaxHeight}
          fitWithinMaxHeight={true}
          onRefreshFile={onRefreshFile}
          className={className}
          captionLocalizedNodes={resolved.localizedNodes}
          captionPlainText={resolved.plainText}
        />
      ));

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
