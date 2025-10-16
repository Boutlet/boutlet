/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
/* eslint-disable jsx-a11y/media-has-caption */
import DOMPurify from 'dompurify';
import React, { type JSX } from 'react';
import { flushSync } from 'react-dom';

import useQueries from '~/hooks/use-queries';
import { cn, parseQuery } from '~/lib/utils';

import TickerWidget from '../widgets/ticker-widget';

// ===== Types matching your schemas (trimmed to what's needed here) =====
export type Mark = {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
};

export type InlineNode =
  | { type: 'text'; text: string; mark?: Mark }
  | { type: 'link'; href: string; title?: string; children?: InlineNode[] }
  | { type: 'br' };

export interface SocialImage {
  // 원본
  isPublic: boolean; // 공개 여부
  contentType: string;
  originalKey?: string;
  originalUrl?: string;
  width?: number; // 최대 w1920
  height?: number;
  bytes?: number;
  hash: string;
  blurhash?: string;
  dominantColorHex?: string;
  // 리사이즈
  smallKey?: string; // w480
  smallUrl?: string;
  mediumKey?: string; // w720
  mediumUrl?: string;
  largeKey?: string; // w1080
  largeUrl?: string;
  xLargeKey?: string; // w1440
  xLargeUrl?: string;
  previewKey?: string; // w240
  previewUrl?: string;
}

export interface SocialResource {
  isPublic: boolean; // 공개 여부
  contentType: string;
  key?: string; // 저장소 키(예: S3 객체 키)
  url: string; // 원본/저장소 URL(예: S3/CloudFront)
  width?: number;
  height?: number;
  bytes?: number;
  durationSec?: number; // 비디오
  posterKey?: string; // 비디오 썸네일 저장소 키(예: S3 객체 키)
  posterUrl?: string; // 비디오 썸네일
  meta?: Record<string, unknown>; // EXIF, codec 등
}

export type ParagraphBlock = { type: 'paragraph'; children: InlineNode[] };
export type HeadingBlock = {
  type: 'heading';
  level: 1 | 2 | 3 | 4 | 5 | 6;
  children: InlineNode[];
  id?: string;
};
export type QuoteBlock = { type: 'quote'; children: InlineNode[]; cite?: string };
export type ListItem = { children: InlineNode[] };
export type ListBlock = {
  type: 'list';
  ordered?: boolean;
  start?: number;
  tight?: boolean;
  items: ListItem[];
};
export type CodeBlock = {
  type: 'code';
  language?: string;
  code: string;
  filename?: string;
};
export type HtmlBlock = { type: 'html'; html: string };
export type DividerBlock = { type: 'divider' };
export type ImageBlock = {
  type: 'image';
  image: SocialImage;
  alt?: string;
  caption?: InlineNode[]; // 리치 캡션
  align?: 'start' | 'center' | 'end' | 'stretch';
};
export type VideoBlock = {
  type: 'video';
  resource: SocialResource; // HLS/DASH/MP4 등
  caption?: InlineNode[];
  autoplay?: boolean;
  loop?: boolean;
  muted?: boolean;
  controls?: boolean;
};
export type EmbedBlock = {
  type: 'embed';
  provider: 'twitter' | 'youtube' | 'instagram' | 'custom';
  url?: string;
  html?: string;
  title?: string;
  width?: number;
  height?: number;
};

export type ContentBlock =
  | ParagraphBlock
  | HeadingBlock
  | QuoteBlock
  | ListBlock
  | CodeBlock
  | ImageBlock
  | VideoBlock
  | DividerBlock
  | HtmlBlock
  | EmbedBlock;

export type SocialStructure = {
  blocks: ContentBlock[]; // populated SocialBlock docs (with discriminator fields)
};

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
      return <React.Fragment key={i}>{withS}</React.Fragment>;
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
const Paragraph: React.FC<{ block: ParagraphBlock }> = ({ block }) => (
  <p className="leading-7 text-foreground/90">{renderInline(block.children)}</p>
);

const Heading: React.FC<{ block: HeadingBlock }> = ({ block }) => {
  const Tag = `h${block.level}` as unknown as keyof JSX.IntrinsicElements;
  const classMap: Record<number, string> = {
    1: 'text-3xl font-bold tracking-tight',
    2: 'text-2xl font-bold tracking-tight',
    3: 'text-xl font-semibold',
    4: 'text-lg font-semibold',
    5: 'text-base font-semibold',
    6: 'text-sm font-semibold',
  };
  return (
    <Tag id={block.id} className={`${classMap[block.level]} text-foreground`}>
      {renderInline(block.children)}
    </Tag>
  );
};

const Quote: React.FC<{ block: QuoteBlock }> = ({ block }) => (
  <blockquote className="border-l-4 border-border pl-4 text-foreground/80 italic">
    {renderInline(block.children)}
    {block.cite && <cite className="mt-2 block text-sm opacity-70">— {block.cite}</cite>}
  </blockquote>
);

const List: React.FC<{ block: ListBlock }> = ({ block }) => {
  const Wrapper = block.ordered ? 'ol' : 'ul';
  const start = block.ordered ? (block.start ?? 1) : undefined;
  return (
    <Wrapper
      className={cn('list-outside marker:text-muted-foreground', {
        'list-depth': !block.ordered,
        'list-decimal': block.ordered,
      })}
      start={start as any}
    >
      {block.items.map((it, idx) => (
        <li key={idx} className="leading-7">
          {renderInline(it.children)}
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
  block: ContentBlock;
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
