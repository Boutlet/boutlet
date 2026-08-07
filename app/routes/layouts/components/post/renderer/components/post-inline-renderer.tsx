/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import type { InlineNode } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import { applyI18nPlainTextToInlineNodes } from '../utils/post-inline-i18n';

function textStyleToClassName(node: Extract<InlineNode, { type: 'text' }>): string {
  return cn({
    ...(node.style?.textColor && {
      'text-gray-400 dark:text-gray-400': node.style.textColor === 'gray',
      'text-amber-900 dark:text-amber-600': node.style.textColor === 'brown',
      'text-red-600 dark:text-red-400': node.style.textColor === 'red',
      'text-orange-500 dark:text-orange-300': node.style.textColor === 'orange',
      'text-yellow-500 dark:text-yellow-200': node.style.textColor === 'yellow',
      'text-green-600 dark:text-green-400': node.style.textColor === 'green',
      'text-blue-600 dark:text-blue-400': node.style.textColor === 'blue',
      'text-purple-600 dark:text-purple-400': node.style.textColor === 'purple',
      'text-pink-500 dark:text-pink-400': node.style.textColor === 'pink',
    }),
    ...(node.style?.backgroundColor && {
      'bg-gray-400 dark:bg-gray-400': node.style.backgroundColor === 'gray',
      'bg-amber-900 dark:bg-amber-600': node.style.backgroundColor === 'brown',
      'bg-red-600 dark:bg-red-400': node.style.backgroundColor === 'red',
      'bg-orange-500 dark:bg-orange-300': node.style.backgroundColor === 'orange',
      'bg-yellow-500 dark:bg-yellow-200': node.style.backgroundColor === 'yellow',
      'bg-green-600 dark:bg-green-400': node.style.backgroundColor === 'green',
      'bg-blue-600 dark:bg-blue-400': node.style.backgroundColor === 'blue',
      'bg-purple-600 dark:bg-purple-400': node.style.backgroundColor === 'purple',
      'bg-pink-500 dark:bg-pink-400': node.style.backgroundColor === 'pink',
    }),
  });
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
  userPostsType: 'link' | 'sheet' | 'none' = 'link',
): ReactNode {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { openUserPostsSheet } = useSideBarStore();

  switch (node.type) {
    case 'text': {
      let content: ReactNode = renderInlinePlainTextWithLineBreaks(node.text);

      if (node.marks?.code) {
        content = <code className="inline-code">{content}</code>;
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
        <Link to={`/@${node.handle}`}>
          <span
            key={key}
            className="cursor-pointer font-semibold text-brand hover:underline"
            data-mention-user-id={node.userId}
            data-mention-handle={node.handle}
          >
            @{node.handle}
          </span>
        </Link>
      ) : (
        <span
          key={key}
          className={cn('font-semibold text-brand', {
            'cursor-pointer hover:underline': userPostsType !== 'none',
          })}
          data-mention-user-id={node.userId}
          data-mention-handle={node.handle}
          onClick={(e) => {
            if (userPostsType === 'none') return;
            e.stopPropagation();
            openUserPostsSheet(node.handle);
          }}
        >
          @{node.handle}
        </span>
      );

    case 'link':
      return (
        <a
          key={key}
          href={node.href}
          title={node.title}
          target="_blank"
          rel="noreferrer noopener"
          className="underline underline-offset-2 hover:opacity-80"
        >
          <PostInlineRenderer nodes={node.children} userPostsType={userPostsType} />
        </a>
      );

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
}: {
  nodes?: InlineNode[];
  localizedNodes?: InlineNode[] | null;
  plainText?: string | null;
  userPostsType?: 'link' | 'sheet' | 'none';
  className?: string;
}) {
  if (localizedNodes) {
    return (
      <span className={cn(className)}>
        {localizedNodes.map((node, index) =>
          renderInlineNode(node, `${node.type}-${index}`, userPostsType),
        )}
      </span>
    );
  }

  const trimmed = typeof plainText === 'string' ? plainText.trim() : '';
  if (trimmed.length > 0) {
    const mergedNodes = applyI18nPlainTextToInlineNodes(nodes, trimmed);
    if (mergedNodes) {
      return (
        <span className={cn(className)}>
          {mergedNodes.map((node, index) =>
            renderInlineNode(node, `${node.type}-${index}`, userPostsType),
          )}
        </span>
      );
    }

    return (
      <span className={cn(className)}>
        {renderInlinePlainTextWithLineBreaks(trimmed)}
      </span>
    );
  }

  if (!nodes?.length) return null;

  return (
    <span className={cn(className)}>
      {nodes.map((node, index) =>
        renderInlineNode(node, `${node.type}-${index}`, userPostsType),
      )}
    </span>
  );
}
