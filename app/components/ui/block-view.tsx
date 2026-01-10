/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
/* eslint-disable jsx-a11y/media-has-caption */
import DOMPurify from 'dompurify';
import React, { type JSX } from 'react';
import { flushSync } from 'react-dom';

import useQueries from '~/hooks/use-queries';
import type {
  CodeBlock,
  ContentBlock,
  EmbedBlock,
  HeadingBlock,
  HtmlBlock,
  ImageBlock,
  InlineNode,
  ListBlock,
  ParagraphBlock,
  QuoteBlock,
  VideoBlock,
} from '~/lib/social-note/types/social-block';
import { cn, parseQuery } from '~/lib/utils';

import TickerWidget from '../widgets/ticker-widget';
import { Checkbox } from './checkbox';

// ===== Utility: Inline rendering =====
function renderInline(nodes: InlineNode[] | undefined): React.ReactNode {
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
      const base = n.text;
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

// ===== Blocks =====
const Paragraph: React.FC<{
  block: ParagraphBlock & { style?: Record<string, string> };
}> = ({ block }) => (
  <p
    className={cn('leading-7 text-foreground/90', {
      'text-left': block.style?.textAlign === 'left',
      'text-center': block.style?.textAlign === 'center',
      'text-right': block.style?.textAlign === 'right',
    })}
  >
    {renderInline(block.children)}
  </p>
);

const Heading: React.FC<{ block: HeadingBlock & { style?: Record<string, string> } }> = ({
  block,
}) => {
  const Tag = `h${block.level}` as unknown as keyof JSX.IntrinsicElements;
  const classMap: Record<number, string> = {
    1: 'text-3xl font-bold tracking-tight',
    2: 'text-2xl font-bold tracking-tight',
    3: 'text-xl font-semibold tracking-tight',
    4: 'text-lg font-semibold tracking-tight',
    5: 'text-base font-semibold',
    6: 'text-sm font-semibold',
  };
  return (
    <Tag
      id={block.id}
      className={cn(classMap[block.level], 'text-foreground', {
        'text-left': block.style?.textAlign === 'left',
        'text-center': block.style?.textAlign === 'center',
        'text-right': block.style?.textAlign === 'right',
      })}
    >
      {renderInline(block.children)}
    </Tag>
  );
};

const Quote: React.FC<{ block: QuoteBlock }> = ({ block }) => (
  <blockquote className="border-l-4 border-border pl-4 text-foreground/80">
    {renderInline(block.children)}
    {block.cite && <cite className="mt-2 block text-sm opacity-70">— {block.cite}</cite>}
  </blockquote>
);

const List = ({
  block,
  depth = 0,
  sublists,
}: {
  block: ListBlock & { style?: Record<string, string> };
  depth?: number;
  sublists?: ListBlock[];
}) => {
  const kind = block.kind ?? (block.ordered ? 'ordered' : 'bullet');
  const Wrapper = kind === 'ordered' ? 'ol' : 'ul';
  const isOnlyChecklists = sublists?.every((lst) => lst.kind === 'check') ?? false;
  const wrapperClass = cn(
    'my-2 space-y-1',
    // 들여쓰기 (depth 증가할수록)
    { 'ml-6': depth > 0 },
    { 'ml-12': depth > 0 && isOnlyChecklists },
    { 'ml-6': depth <= 0 },
    // marker 스타일
    kind === 'ordered' ? 'list-decimal' : kind === 'bullet' ? 'list-disc' : 'list-none',
    'list-outside marker:text-muted-foreground',
  );
  const start = kind === 'ordered' ? (block.start ?? 1) : undefined;
  return (
    <Wrapper className={wrapperClass} start={start as any}>
      {block.items.map((it, idx) => (
        <li
          key={idx}
          className={cn('relative leading-7', {
            'right-6': kind === 'check',
            // ? 리스트는 textAlign 스타일 적용 안함
            // 'text-left': block.style?.textAlign === 'left',
            // 'text-center': block.style?.textAlign === 'center',
            // 'text-right': block.style?.textAlign === 'right',
          })}
        >
          {kind === 'check' ? (
            <label className="flex items-center gap-2">
              <Checkbox checked={!!it.checked} readOnly />
              <span className={cn(!!it.checked && 'line-through opacity-70')}>
                {renderInline(it.children)}
              </span>
            </label>
          ) : (
            <span>{renderInline(it.children)}</span>
          )}
          {/* 하위 리스트 재귀 */}
          {it.sublists?.length ? (
            <div className="mt-1">
              {it.sublists.map((sub, subIdx) => (
                <List key={subIdx} block={sub} depth={depth + 1} sublists={it.sublists} />
              ))}
            </div>
          ) : null}
        </li>
      ))}
    </Wrapper>
  );
};

const Code: React.FC<{ block: CodeBlock }> = ({ block }) => (
  <pre className="overflow-x-auto rounded-lg bg-muted p-4 text-sm">
    <code>{block.code}</code>
  </pre>
);

const Html: React.FC<{ block: HtmlBlock }> = ({ block }) => (
  <div
    className="prose prose-invert max-w-none"
    dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(block.html) }}
  />
);

const Divider: React.FC = () => <hr className="my-6 border-border" />;

const ImageBlockView: React.FC<{
  block: ImageBlock;
  onFullscreen: (url: string) => void;
}> = ({ block, onFullscreen }) => {
  const { image, alt, caption, align } = block;
  const alignClass =
    align === 'center'
      ? 'mx-auto'
      : align === 'end'
        ? 'ml-auto'
        : align === 'stretch'
          ? 'w-full'
          : '';
  // Choose the best variant if available (simple example: prefer largest width <= 1280)
  const src = image?.mediumUrl ?? image.originalUrl;
  const w = image?.width;
  const h = image?.height;
  const ratio = w && h ? (h / w) * 100 : undefined;

  return (
    <figure className={`my-4 ${alignClass}`}>
      {ratio ? (
        <div className="relative w-full" style={{ maxWidth: w ? `${w}px` : undefined }}>
          <div style={{ paddingTop: `${ratio}%` }} />
          <img
            src={src}
            alt={alt ?? ''}
            className="absolute top-0 left-0 h-full w-full rounded-lg object-cover shadow"
            loading="lazy"
            onClick={() => onFullscreen(src)}
          />
        </div>
      ) : (
        <img
          src={src}
          alt={alt ?? ''}
          className="rounded-lg shadow"
          loading="lazy"
          onClick={() => onFullscreen(src)}
        />
      )}
      {caption && caption.length > 0 && (
        <figcaption className="mt-2 text-center text-sm text-muted-foreground">
          {renderInline(caption)}
        </figcaption>
      )}
    </figure>
  );
};

const VideoBlockView: React.FC<{ block: VideoBlock }> = ({ block }) => (
  <figure className="my-4">
    <video
      src={block.resource.url}
      controls={block.controls ?? true}
      autoPlay={block.autoplay}
      loop={block.loop}
      muted={block.muted}
      poster={block.resource.posterUrl}
      className="w-full rounded-lg shadow"
    />
    {block.caption && block.caption.length > 0 && (
      <figcaption className="mt-2 text-center text-sm text-muted-foreground">
        {renderInline(block.caption)}
      </figcaption>
    )}
  </figure>
);

const EmbedView: React.FC<{ block: EmbedBlock }> = ({ block }) => {
  // If HTML is provided, prefer sanitized embed HTML
  if (block.html) {
    return (
      <div
        className="my-4"
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(block.html) }}
      />
    );
  }
  // Fallbacks by provider (simple examples)
  if (block.provider === 'youtube' && block.url) {
    const url = new URL(block.url);
    const id = url.searchParams.get('v') || url.pathname.split('/').pop();
    return (
      <div className="my-4 aspect-video w-full">
        <iframe
          className="h-full w-full rounded-lg"
          src={`https://www.youtube.com/embed/${id}`}
          title={block.title ?? 'YouTube video'}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }
  if (block.url) {
    return (
      <a
        className="my-4 inline-block underline"
        href={block.url}
        target="_blank"
        rel="noreferrer noopener"
      >
        {block.title ?? block.url}
      </a>
    );
  }
  return null;
};

// ===== Block switch =====
export default function BlockView({
  block,
  onFullscreen,
}: {
  block: ContentBlock & { style?: Record<string, string> };
  onFullscreen: (url: string) => void;
}) {
  switch (block.type) {
    case 'paragraph':
      return <Paragraph block={block} />;
    case 'heading':
      return <Heading block={block} />;
    case 'quote':
      return <Quote block={block} />;
    case 'list':
      return <List block={block} />;
    case 'code':
      return <Code block={block} />;
    case 'html':
      return <Html block={block} />;
    case 'divider':
      return <Divider />;
    case 'image':
      return <ImageBlockView block={block} onFullscreen={onFullscreen} />;
    case 'video':
      return <VideoBlockView block={block} />;
    case 'embed':
      return <EmbedView block={block} />;
    default:
      return null;
  }
}
