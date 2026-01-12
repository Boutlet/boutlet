/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
/* eslint-disable jsx-a11y/media-has-caption */
import DOMPurify from 'dompurify';
import React, { type JSX, useState } from 'react';
import { Blurhash } from 'react-blurhash';
import { flushSync } from 'react-dom';

import useQueries from '~/hooks/use-queries';
import type {
  CodeBlock,
  EmbedBlock,
  HeadingBlock,
  HtmlBlock,
  ImageBlock,
  InlineNode,
  ListBlock,
  ParagraphBlock,
  QuoteBlock,
  SocialBlock,
  SocialImage,
  VideoBlock,
} from '~/lib/social-note/types/social-block';
import { cn, parseQuery } from '~/lib/utils';

import TickerWidget from '../widgets/ticker-widget';
import { Checkbox } from './checkbox';
import { Skeleton } from './skeleton';

function renderTextWithNewlines(
  node: InlineNode & { type: 'text' },
  content: React.ReactNode,
) {
  const text = node.text ?? '';
  if (!text.includes('\n')) return content;

  const parts = text.split('\n');
  return parts.map((part, idx) => (
    <React.Fragment key={idx}>
      {idx > 0 && <br />}
      {part}
    </React.Fragment>
  ));
}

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

// ===== Blocks =====
const Paragraph: React.FC<{
  block: ParagraphBlock & SocialBlock;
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

const Heading: React.FC<{ block: HeadingBlock & SocialBlock }> = ({ block }) => {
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
  block: ListBlock & SocialBlock;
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

type ImgCandidate = { url: string; w: number };

function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max);
}

function getImageCandidates(image: SocialImage): ImgCandidate[] {
  const out: ImgCandidate[] = [];

  if (image.previewUrl) out.push({ url: image.previewUrl, w: 240 });
  if (image.smallUrl) out.push({ url: image.smallUrl, w: 480 });
  if (image.mediumUrl) out.push({ url: image.mediumUrl, w: 720 });
  if (image.largeUrl) out.push({ url: image.largeUrl, w: 1080 });
  if (image.xLargeUrl) out.push({ url: image.xLargeUrl, w: 1440 });

  // original은 src fallback/풀스크린 우선용
  if (image.originalUrl) {
    out.push({ url: image.originalUrl, w: image.width ?? 2000 });
  }

  // url 중복 제거 + w 오름차순
  const map = new Map<string, ImgCandidate>();
  for (const c of out) {
    const prev = map.get(c.url);
    if (!prev || c.w > prev.w) map.set(c.url, c);
  }
  return Array.from(map.values()).sort((a, b) => a.w - b.w);
}

// targetW 이상 중 최소, 없으면 최대
function pickBestSrc(cands: ImgCandidate[], targetW: number): string {
  const over = cands.find((c) => c.w >= targetW);
  return (over ?? cands[cands.length - 1])?.url ?? '';
}

function buildSizes(targetW?: number) {
  if (targetW && targetW > 0) return `${Math.round(targetW)}px`;
  return '(max-width: 720px) 100vw, 720px';
}

const ImageBlockView: React.FC<{
  block: ImageBlock & SocialBlock;
  onFullscreen: (url: string) => void;
  maxH?: number;
}> = ({ block, onFullscreen, maxH = 400 }) => {
  const { image, alt, caption, align, style } = block;
  const [loaded, setLoaded] = useState(false);

  const cands = getImageCandidates(image);

  // width 결정:
  // - 지정 시: 그 값을 720 상한으로
  // - 미지정: 720을 기본 폭으로 (피드에서 너무 커지는 것 방지)
  const targetW = style?.width ? clamp(style.width, 1, 720) : 720;

  // height 정책:
  // - 메타(width/height)가 있을 때만 비율로 계산해서 500 초과 시 cover
  // - 메타 없으면 무조건 h-auto (cover 적용 안 함)
  const hasRatioMeta =
    typeof image.width === 'number' &&
    typeof image.height === 'number' &&
    image.width > 0 &&
    image.height > 0;

  const ratio = hasRatioMeta ? image.height / image.width : undefined;
  const naturalH = ratio ? targetW * ratio : undefined;
  const shouldCover = typeof naturalH === 'number' && naturalH > maxH;

  // srcSet/sizes
  const src = pickBestSrc(cands, targetW);
  const srcSet =
    cands.length > 0 ? cands.map((c) => `${c.url} ${c.w}w`).join(', ') : undefined;
  const sizes = buildSizes(style?.width ? targetW : undefined);

  // 풀스크린은 원본 우선
  const fullscreenSrc = image.originalUrl ?? cands[cands.length - 1]?.url ?? src;

  // 컨테이너 크기(레이아웃 쉬프트 방지)
  // - cover: height 고정 500
  // - 비-cover + ratio메타: aspectRatio로 높이 확보
  // - 비-cover + 메타없음: 높이 예측 불가(이 경우는 완벽 CLS 불가)
  const wrapperStyle: React.CSSProperties = {
    width: `${targetW}px`,
    maxWidth: '100%',
    ...(shouldCover
      ? { height: `${maxH}px` }
      : hasRatioMeta
        ? { aspectRatio: `${image.width}/${image.height}` } // modern browsers
        : {}),
  };

  return (
    <figure
      className={cn('my-4 flex w-full', {
        'justify-center': align === 'center',
        'justify-end': align === 'right',
      })}
    >
      <div className="max-w-full">
        <div
          className={cn(
            'relative overflow-hidden rounded-lg',
            'cursor-zoom-in',
            // ratio 메타가 없고 cover도 아니면 높이 미정이므로 배경색 정도만
            !shouldCover && !hasRatioMeta && 'bg-muted',
          )}
          style={wrapperStyle}
          onClick={(e) => {
            e.stopPropagation();
            onFullscreen(fullscreenSrc);
          }}
        >
          {/* Placeholder: Blurhash (이미지 로드 전만 표시) */}
          {!loaded && (
            <div className="absolute inset-0">
              {image.blurhash ? (
                <Blurhash
                  hash={image.blurhash}
                  width="100%"
                  height="100%"
                  // punch는 취향. 살짝 올리면 더 선명
                  punch={1}
                />
              ) : (
                <Skeleton className="h-full w-full" />
              )}
            </div>
          )}
          {/* 실제 이미지: 로드 전엔 투명 처리 -> 로드 완료 시 fade-in */}
          <img
            src={src}
            srcSet={srcSet}
            sizes={srcSet ? sizes : undefined}
            alt={alt ?? ''}
            loading="lazy"
            draggable={false}
            onLoad={() => setLoaded(true)}
            onError={() => setLoaded(true)} // 에러 나도 placeholder 무한 고정 방지
            className={cn(
              'relative z-1 block w-full transition-opacity duration-300 select-none',
              loaded ? 'opacity-100' : 'opacity-0',
              shouldCover ? 'h-full object-cover object-center' : 'h-auto',
            )}
          />
        </div>
        {caption && caption.length > 0 && (
          <figcaption className="mt-2 text-center text-sm text-muted-foreground">
            {renderInline(caption)}
          </figcaption>
        )}
      </div>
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
  imageMaxH,
}: {
  block: SocialBlock;
  onFullscreen: (url: string) => void;
  imageMaxH?: number;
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
      return (
        <ImageBlockView block={block} onFullscreen={onFullscreen} maxH={imageMaxH} />
      );
    case 'video':
      return <VideoBlockView block={block} />;
    case 'embed':
      return <EmbedView block={block} />;
    default:
      return null;
  }
}
