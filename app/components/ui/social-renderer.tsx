/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
/* eslint-disable jsx-a11y/media-has-caption */
import DOMPurify from 'dompurify';
import { XIcon } from 'lucide-react';
import React, { type JSX, memo, useCallback, useEffect, useMemo, useState } from 'react';

import { AssetType, OrderBy } from '~/common/constants';
import Ai from '~/components/svg/ai-sparkle.svg?react';
import { useCurrency } from '~/hooks/use-currency';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import GlobalCryptoItem from '~/routes/layouts/components/header/components/global-search/components/global-crypto-item';
import GlobalStableItem from '~/routes/layouts/components/header/components/global-search/components/global-stable-item';
import type { ClientAsset, ClientAssetStat } from '~/routes/pages/markets/types/crypto';
import type { ClientTicker } from '~/routes/pages/markets/types/exchanges';
import { useFeedStore } from '~/stores/use-feed-store';

import { Avatar } from './avatar';
import { Button } from './button';
import { Dialog, DialogContent } from './dialog';
import LazyImage from './lazy-image';
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from './preview-card';
import { SvgRenderer } from './svg-renderer';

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

export type ResourceVariant = {
  url: string;
  width?: number;
  height?: number;
  mime?: string;
};

export type Resource = {
  url: string;
  width?: number;
  height?: number;
  mime?: string;
  sizeBytes?: number;
  durationSec?: number;
  posterUrl?: string;
  variants?: ResourceVariant[];
  meta?: any;
};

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
  resource: Resource;
  alt?: string;
  caption?: InlineNode[];
  align?: 'start' | 'center' | 'end' | 'stretch';
};
export type VideoBlock = {
  type: 'video';
  resource: Resource;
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
  title?: string;
  excerpt?: string;
  cover?: Resource;
  blocks: ContentBlock[]; // populated SocialBlock docs (with discriminator fields)
  textContent?: string;
  fetchedAt: string | Date;
  publishedAt?: string | Date;
  updatedAt: string | Date;
  og?: {
    title?: string;
    description?: string;
    image?: Resource;
    publishedTime?: string | Date;
  };
};

// ===== Utility: Inline rendering =====
function renderInline(nodes: InlineNode[] | undefined): React.ReactNode {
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
      className="ml-6 list-outside marker:text-muted-foreground"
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
  const { resource, alt, caption, align } = block;
  const alignClass =
    align === 'center'
      ? 'mx-auto'
      : align === 'end'
        ? 'ml-auto'
        : align === 'stretch'
          ? 'w-full'
          : '';
  // Choose the best variant if available (simple example: prefer largest width <= 1280)
  const candidate =
    resource.variants && resource.variants.length > 0
      ? [...resource.variants].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]
      : undefined;
  const src = candidate?.url ?? resource.url;
  const w = candidate?.width ?? resource.width;
  const h = candidate?.height ?? resource.height;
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
const BlockView: React.FC<{
  block: ContentBlock;
  onFullscreen: (url: string) => void;
}> = ({ block, onFullscreen }) => {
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
};

// ===== Main Article Renderer =====
interface Props {
  social: ClientSocial;
  ref?: React.Ref<HTMLDivElement>;
  className?: string;
}

export default memo(function SocialArticleRenderer({ social, ref, className }: Props) {
  const { t, globalInit } = useRootLoaderData();
  const [language] = useLanguage();
  const [currency] = useCurrency();

  const [stableTickers, setStableTickers] = useState<ClientTicker[]>([]);
  useEffect(() => {
    if (!globalInit) return;
    globalInit.stableTickers.then((data) => {
      if (data.items && data.items.length > 0) {
        setStableTickers(data.items);
      }
    });
  }, [globalInit]);

  const relatedAssetStats = useMemo(() => {
    const map = new Map<string, ClientAssetStat>();
    social.relatedAssetStats.forEach((ras) => {
      if (!map.has(ras.asset.symbol)) {
        map.set(ras.asset.symbol, ras as ClientAssetStat);
      }
    });
    return Array.from(map.values());
  }, [social.relatedAssetStats]);

  // NOTE: `structure.blocks`는 populate된 SocialBlock 문서 배열이라고 가정합니다.
  // 각 문서는 { type: 'paragraph' | 'heading' | ... , ...필드 } 형태.
  const structure = social.structure as SocialStructure;
  const blocks = (social.structure.blocks ?? []) as ContentBlock[];

  // 관련 코인 중복 제거
  // const relatedAssetStats;

  // 관련코인, AI 요약 프리뷰 토글
  const [relatedCoins, setRelatedCoins] = useState(false);
  const [openAiSummary, setOpenAiSummary] = useState(false);

  // 이미지 풀스크린
  const { fullscreen, handleFullscreenChange } = useFeedStore();
  const [fullscreenSrc, setFullscreenSrc] = useState<string | null>(null);
  const handleImageClick = useCallback(
    (url: string) => {
      setFullscreenSrc(url);
      handleFullscreenChange(true);
    },
    [handleFullscreenChange],
  );

  return (
    <article className={className} ref={ref}>
      {structure.cover && (
        <div className="mb-6">
          <img
            src={structure.cover.url}
            alt={structure.title ?? 'cover'}
            className="h-auto w-full rounded-xl object-cover"
          />
        </div>
      )}

      {structure.title && (
        <h1 className="mb-4 text-3xl font-extrabold tracking-tight">{structure.title}</h1>
      )}
      {structure.excerpt && (
        <p className="-mt-1 mb-6 text-lg text-muted-foreground">{structure.excerpt}</p>
      )}

      <div className="mt-4 flex items-start justify-between gap-2 text-sm text-muted-foreground t:items-center">
        {social.publishedAt && (
          <time dateTime={new Date(social.publishedAt).toISOString()}>
            {new Date(social.publishedAt).toLocaleString()}
          </time>
        )}

        <div className="flex flex-col-reverse items-end gap-2 t:flex-row t:items-center t:gap-3">
          {relatedAssetStats.length > 0 && (
            <PreviewCard
              delay={50}
              closeDelay={0}
              open={relatedCoins}
              onOpenChange={setRelatedCoins}
            >
              <PreviewCardTrigger
                onClick={() => setRelatedCoins(!relatedCoins)}
                render={(props) => (
                  <div className="flex items-center gap-1 p-1" {...props}>
                    {relatedAssetStats
                      .slice(0, 5)
                      .map((as, i) =>
                        as.asset.avatarSvg ? (
                          <SvgRenderer
                            key={i}
                            svg={as.asset.avatarSvg}
                            className="size-5 overflow-hidden rounded-full"
                          />
                        ) : (
                          <Avatar
                            key={i}
                            src={as.asset.avatar.small}
                            fallback={as.asset.symbol.substring(0, 2)}
                            className="size-5!"
                          />
                        ),
                      )}
                    {relatedAssetStats.length > 5 && (
                      <span
                        className="ml-[1px] text-[12px] leading-[12px] tracking-tighter text-foreground/80 select-none"
                        {...props}
                      >
                        +{relatedAssetStats.length - 5}
                      </span>
                    )}
                  </div>
                )}
              />
              <PreviewCardContent>
                <h6 className="mb-2 flex items-center gap-[5px] text-xs font-normal text-muted-foreground">
                  <span className="">{t.sideBar.feed.articles.relatedAssets}</span>
                </h6>
                <div className="grid max-h-[285px] grid-cols-1 gap-4 overflow-y-auto t:max-h-[440px]">
                  {relatedAssetStats.map((ras, i) =>
                    ras.asset.types.includes(AssetType.STABLE) ? (
                      <GlobalStableItem
                        key={i}
                        asset={ras.asset as ClientAsset}
                        assetStat={ras as ClientAssetStat}
                        ticker={stableTickers.find(
                          (t) => t.base === ras.asset.symbol && t.quote === currency,
                        )}
                      />
                    ) : (
                      <GlobalCryptoItem
                        key={i}
                        asset={ras.asset as ClientAsset}
                        assetStat={ras as ClientAssetStat}
                        orderBy={OrderBy.VOLUME}
                      />
                    ),
                  )}
                </div>
              </PreviewCardContent>
            </PreviewCard>
          )}
          {social.aiSummary && (
            <PreviewCard
              delay={50}
              closeDelay={0}
              open={openAiSummary}
              onOpenChange={setOpenAiSummary}
            >
              <PreviewCardTrigger
                render={(props) => (
                  <Button
                    variant="outline"
                    size="xs"
                    className="hover:bg-transparent"
                    onClick={() => setOpenAiSummary(!openAiSummary)}
                    {...props}
                  >
                    <Ai className="size-3 text-foreground/60" />
                    <p className="truncate pt-0.5 text-[12px] leading-[12px] font-normal text-foreground/80">
                      {t.assistant.aiSummary}
                    </p>
                  </Button>
                )}
              />
              <PreviewCardContent className="w-80 bg-background p-5">
                <h6 className="mb-2 flex items-center gap-[5px] text-xs font-normal text-muted-foreground">
                  <Ai className="size-3 text-foreground/60" />
                  <span className="pt-[1px]">{t.assistant.aiSummary}</span>
                </h6>
                <p className="text-accent-foreground">{social.aiSummary}</p>
              </PreviewCardContent>
            </PreviewCard>
          )}
        </div>
      </div>

      <section className="mt-8 space-y-6 t:mt-10">
        {blocks.map((b, idx) => (
          <BlockView key={idx} block={b} onFullscreen={handleImageClick} />
        ))}
      </section>

      {social.externalPost && (
        <div className="mt-8 text-right">
          <a href={social.externalPost.link} target="_blank" rel="noreferrer noopener">
            <Button variant="outline" size="sm" className="cursor-pointer">
              {language === 'ko'
                ? `${social.provider.nameKo}에서 보기`
                : `See on ${social.provider.name}`}
            </Button>
          </a>
        </div>
      )}

      {/* 이미지 풀스크린 */}
      <Dialog open={fullscreen} onOpenChange={handleFullscreenChange}>
        <DialogContent className="fixed top-0! left-0! translate-0! border-none! duration-75">
          <div
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                handleFullscreenChange(false);
              }
            }}
            className="fixed inset-0 z-200 flex h-dvh w-dvw items-center justify-center bg-black/90"
            onClick={() => {
              handleFullscreenChange(false);
            }}
          >
            <Button
              className="absolute top-4 right-4 text-muted-foreground hover:bg-muted-foreground/60"
              variant="ghost"
              size="icon-lg"
            >
              <XIcon />
              <span className="sr-only">Close</span>
            </Button>
            <div className="" onClick={(e) => e.stopPropagation()}>
              <LazyImage
                src={fullscreenSrc}
                alt="fullscreen"
                className="aspect-auto h-auto max-w-full object-contain object-center select-none d:max-w-[90vw]"
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
});
