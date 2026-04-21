/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { Fragment } from 'react/jsx-runtime';
import { flushSync } from 'react-dom';

import TickerWidget from '~/components/widgets/ticker-widget/ticker-widget';
import useQueries from '~/hooks/use-queries';
import type { InlineNode } from '~/lib/social-note/types/social-block';
import { cn, parseQuery } from '~/lib/utils';

export function renderTextWithNewlines(
  node: InlineNode & { type: 'text' },
  content: React.ReactNode,
) {
  const text = node.text ?? '';
  if (!text.includes('\n')) return content;

  const parts = text.split('\n');
  return parts.map((part, idx) => (
    <Fragment key={idx}>
      {idx > 0 && <br />}
      {part}
    </Fragment>
  ));
}

// ===== Utility: Inline rendering =====
export function renderInline(nodes: InlineNode[] | undefined): React.ReactNode {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const [, setQueries] = useQueries<{
    feed?: string;
  }>();
  const handleFeedLinkClick = (docId: string) => {
    flushSync(() => {
      setQueries(() => {
        const params = new URLSearchParams(window.location.search);
        params.set('feed', docId);
        return params;
      });
    });
  };
  if (!nodes || nodes.length === 0) return null;
  return nodes.map((n, i) => {
    if (n.type === 'text') {
      // 멘션인 경우
      if (n.handle) {
        return (
          <span
            key={i}
            className="py-px font-semibold text-brand"
            data-mention-id={n.handle}
          >
            @{n.handle}
          </span>
        );
      }
      const base = renderTextWithNewlines(n as any, n.text ?? '');
      const withCode = n.mark?.code ? (
        <code className="rounded bg-muted px-1 py-0.5 text-[0.95em]">{base}</code>
      ) : (
        base
      );
      const withBold = n.mark?.bold ? <strong>{withCode}</strong> : withCode;
      const withItalic = n.mark?.italic ? <em>{withBold}</em> : withBold;
      const withU = n.mark?.underline ? <u>{withItalic}</u> : withItalic;
      const withS = n.mark?.strike ? <s>{withU}</s> : withU;
      return (
        <span
          key={i}
          className={cn({
            'text-gray-400 dark:text-gray-400': n.style?.textColor === 'gray',
            'text-amber-900 dark:text-amber-600': n.style?.textColor === 'brown',
            'text-red-600 dark:text-red-400': n.style?.textColor === 'red',
            'text-orange-500 dark:text-orange-300': n.style?.textColor === 'orange',
            'text-yellow-500 dark:text-yellow-200': n.style?.textColor === 'yellow',
            'text-green-600 dark:text-green-400': n.style?.textColor === 'green',
            'text-blue-600 dark:text-blue-400': n.style?.textColor === 'blue',
            'text-purple-600 dark:text-purple-400': n.style?.textColor === 'purple',
            'text-pink-500 dark:text-pink-400': n.style?.textColor === 'pink',
          })}
        >
          {withS}
        </span>
      );
    }
    if (n.type === 'link') {
      // TODO: /feed 형태는 안쓸 예정이므로 추후 삭제
      const isFeedLink = n.href.startsWith('/feed:');
      if (isFeedLink) {
        return (
          <p
            key={i}
            className="line-clamp-1 cursor-pointer underline underline-offset-2 hover:opacity-80"
            onClick={(e) => {
              e.stopPropagation();
              handleFeedLinkClick(n.href.replace('/feed:', ''));
            }}
          >
            {renderInline(n.children)}
          </p>
        );
      }
      // * 위젯의 경우 별도 파싱 (widget:...)
      const isWidget = n.href.startsWith('widget:');
      if (isWidget) {
        const command = n.href.replace('widget:', '');
        const [widget, query] = command.split('?');
        const params = parseQuery(query);
        switch (widget) {
          case 'feed': {
            return (
              <p
                key={i}
                className="line-clamp-1 cursor-pointer underline underline-offset-2 hover:opacity-80"
                onClick={(e) => {
                  e.stopPropagation();
                  handleFeedLinkClick(params.id as string);
                }}
              >
                {renderInline(n.children)}
              </p>
            );
          }
          case 'ticker': {
            return <TickerWidget key={i} symbol={params.symbol as string} />;
          }
          default:
            return null;
        }
      }
      return (
        <a
          key={i}
          href={n.href}
          title={n.title}
          target="_blank"
          rel="noreferrer noopener"
          className="underline underline-offset-2 hover:opacity-80"
          onClick={(e) => e.stopPropagation()}
        >
          {renderInline(n.children)}
        </a>
      );
    }
    if (n.type === 'br') {
      return <br key={i} />;
    }
    return null;
  });
}
