import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

import type { InlineNode } from '~/common/types/post-blocks-v1.types';

import {
  getContentBackgroundColor,
  getContentTextColor,
} from '../utils/post-content-colors';
import { applyI18nPlainTextToInlineNodes } from '../utils/post-inline-i18n';
import { getPostLinkHref } from '../utils/post-link-url';
import { usePostTextLanguage } from './post-content-language-context';

function textStyleToClassName(node: Extract<InlineNode, { type: 'text' }>): string {
  return cn(
    getContentTextColor(node.style?.textColor),
    getContentBackgroundColor(node.style?.backgroundColor),
  );
}

export function renderInlinePlainTextWithLineBreaks(text: string): ReactNode {
  const parts = text.split('\n');
  return parts.map((part, index) => (
    <span key={index}>
      {index > 0 && <br />}
      {part}
    </span>
  ));
}

function renderInlineNode(
  node: InlineNode,
  key: React.Key,
  userPostsType: 'link' | 'none' = 'link',
  language?: string,
): ReactNode {
  switch (node.type) {
    case 'text': {
      let content: ReactNode = renderInlinePlainTextWithLineBreaks(node.text);

      if (node.marks?.code) {
        content = (
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.875em] text-neutral-text">
            {content}
          </code>
        );
      }
      if (node.marks?.bold) content = <strong>{content}</strong>;
      if (node.marks?.italic) content = <em>{content}</em>;
      if (node.marks?.underline) content = <u>{content}</u>;
      if (node.marks?.strike) content = <s>{content}</s>;

      return (
        <span key={key} className={textStyleToClassName(node)}>
          {content}
        </span>
      );
    }

    case 'mention':
      return userPostsType === 'link' ? (
        <Link key={key} to={`/@${node.handle}`}>
          <span
            className="font-semibold text-brand-text hover:underline"
            data-mention-user-id={node.userId}
            data-mention-handle={node.handle}
          >
            @{node.handle}
          </span>
        </Link>
      ) : (
        <span
          key={key}
          className="font-semibold text-brand-text"
          data-mention-user-id={node.userId}
          data-mention-handle={node.handle}
        >
          @{node.handle}
        </span>
      );

    case 'link': {
      const href = getPostLinkHref(node.href);
      if (!href)
        return (
          <PostInlineRenderer
            key={key}
            nodes={node.children}
            userPostsType={userPostsType}
            language={language}
          />
        );
      return (
        <a
          key={key}
          href={href}
          title={node.title}
          target="_blank"
          rel="noreferrer noopener"
          className="text-brand-text underline underline-offset-2 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-brand-ring"
        >
          <PostInlineRenderer
            nodes={node.children}
            userPostsType={userPostsType}
            language={language}
          />
        </a>
      );
    }

    case 'br':
      return <br key={key} />;

    default:
      return null;
  }
}

export function PostInlineRenderer({
  nodes,
  localizedNodes,
  plainText,
  userPostsType = 'link',
  className,
  language,
}: {
  nodes?: InlineNode[];
  localizedNodes?: InlineNode[] | null;
  plainText?: string | null;
  userPostsType?: 'link' | 'none';
  className?: string;
  /** Propagates the resolved language to nested links. */
  language?: string;
}) {
  const textLanguage = usePostTextLanguage(Boolean(localizedNodes || plainText?.trim()));
  const contentLanguage = language ?? textLanguage;
  if (localizedNodes) {
    return (
      <span lang={contentLanguage} className={cn(className)}>
        {localizedNodes.map((node, index) =>
          renderInlineNode(node, `${node.type}-${index}`, userPostsType, contentLanguage),
        )}
      </span>
    );
  }

  const trimmed = typeof plainText === 'string' ? plainText.trim() : '';
  if (trimmed.length > 0) {
    const mergedNodes = applyI18nPlainTextToInlineNodes(nodes, trimmed);
    if (mergedNodes) {
      return (
        <span lang={contentLanguage} className={cn(className)}>
          {mergedNodes.map((node, index) =>
            renderInlineNode(
              node,
              `${node.type}-${index}`,
              userPostsType,
              contentLanguage,
            ),
          )}
        </span>
      );
    }

    return (
      <span lang={contentLanguage} className={cn(className)}>
        {renderInlinePlainTextWithLineBreaks(trimmed)}
      </span>
    );
  }

  if (!nodes?.length) return null;

  return (
    <span lang={contentLanguage} className={cn(className)}>
      {nodes.map((node, index) =>
        renderInlineNode(node, `${node.type}-${index}`, userPostsType, contentLanguage),
      )}
    </span>
  );
}
