import type { CSSProperties, ReactNode } from 'react';

import type { InlineNode } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';

function textStyleToCss(node: Extract<InlineNode, { type: 'text' }>): CSSProperties {
  return {
    ...(node.style?.textColor ? { color: node.style.textColor } : {}),
    ...(node.style?.backgroundColor
      ? { backgroundColor: node.style.backgroundColor }
      : {}),
  };
}

function renderTextWithLineBreaks(text: string): ReactNode {
  const parts = text.split('\n');
  return parts.map((part, index) => (
    <span key={index}>
      {index > 0 && <br />}
      {part}
    </span>
  ));
}

function renderInlineNode(node: InlineNode, key: React.Key): ReactNode {
  switch (node.type) {
    case 'text': {
      let content: ReactNode = renderTextWithLineBreaks(node.text);

      if (node.marks?.code) {
        content = (
          <code className="rounded bg-muted px-1 py-0.5 text-[0.95em]">{content}</code>
        );
      }
      if (node.marks?.bold) content = <strong>{content}</strong>;
      if (node.marks?.italic) content = <em>{content}</em>;
      if (node.marks?.underline) content = <u>{content}</u>;
      if (node.marks?.strike) content = <s>{content}</s>;

      return (
        <span key={key} style={textStyleToCss(node)}>
          {content}
        </span>
      );
    }

    case 'mention':
      return (
        <span
          key={key}
          className="font-semibold text-brand"
          data-mention-user-id={node.userId}
          data-mention-handle={node.handle}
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
          <PostInlineRenderer nodes={node.children} />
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
  className,
}: {
  nodes?: InlineNode[];
  className?: string;
}) {
  if (!nodes?.length) return null;

  return (
    <span className={cn(className)}>
      {nodes.map((node, index) => renderInlineNode(node, `${node.type}-${index}`))}
    </span>
  );
}
