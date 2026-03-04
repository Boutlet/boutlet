/* eslint-disable jsx-a11y/anchor-has-content */
/* eslint-disable jsx-a11y/alt-text */
/* eslint-disable jsx-a11y/heading-has-content */
import { useEffect, useMemo, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';

import type { ClientListing } from '~/common/types';
import type { ClientAiChat } from '~/hooks/use-ai/types/ai';
import type { PaywallContentPreview } from '~/lib/social-note/types/social-block';
import { cn } from '~/lib/utils';

import { PaywallPreviewCard } from './widgets/paywall-preview-card';

/** 코드펜스 내부는 건드리지 않고, 빈 줄 기준으로 블록을 묶어줍니다. */
function splitMarkdownIntoBlocks(src?: string): string[] {
  const lines = src?.split(/\r?\n/) ?? [];
  const blocks: string[] = [];
  let buf: string[] = [];
  let inFence = false;

  const pushBlock = () => {
    if (buf.length) {
      blocks.push(buf.join('\n').trimEnd());
      buf = [];
    }
  };

  for (const line of lines) {
    const fenceStartOrEnd = line.trim().startsWith('```');
    if (fenceStartOrEnd) inFence = !inFence;

    // 블록 경계 후보: 빈 줄 & 코드펜스 밖
    if (!inFence && line.trim() === '') {
      pushBlock();
      continue;
    }

    // 헤딩/수평선/인용/리스트 시작은 새 블록으로 취급 (코드펜스 밖일 때)
    if (
      !inFence &&
      (/^#{1,6}\s/.test(line) ||
        /^>\s?/.test(line) ||
        /^-{3,}\s*$/.test(line) ||
        /^[*-]\s+/.test(line) ||
        /^\d+\.\s+/.test(line))
    ) {
      pushBlock();
    }

    buf.push(line);
  }

  pushBlock();
  return blocks.filter(Boolean);
}

/** 최초 마운트 때만 페이드/슬라이드인 */
function FadeInOnce({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [mounted, setMounted] = useState(false);
  const didMount = useRef(false);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      requestAnimationFrame(() => setMounted(true));
    }
  }, []);

  return (
    <div
      className={[
        'transition-all duration-1000 ease-out',
        'translate-y-1 opacity-0',
        'motion-reduce:transform-none motion-reduce:transition-none',
        mounted ? 'translate-y-0 opacity-100' : '',
        className ?? '',
      ].join(' ')}
    >
      {children}
    </div>
  );
}

type PaywallWidgetPayload = {
  method?: string;
  version?: number;
  sourceType?: 'internalPaywall' | 'externalBazaar' | string;

  // listing identity
  id?: string;

  // required for paywall card
  socialDocId?: string;
  paywallKey?: string;
  paywallContentDocId?: string;

  // display
  title?: string;
  description?: string;

  // pricing
  priceAmount?: string | number;
  token?: string;
  network?: string;
  chain?: string;
  payTo?: string;

  // merged fields
  paywallPreview?: PaywallContentPreview;
  isAllowed?: boolean;
};

function isPaywallBlock(block: string) {
  return block.includes('<!--PAYWALL:BEGIN') && block.includes('<!--PAYWALL:END');
}

function extractPaywallJson(block: string): string | null {
  // paywall+json fenced code block extraction
  // supports:
  // ```paywall+json
  // {...}
  // ```
  const re = /```paywall\+json\s*\n([\s\S]*?)\n```/m;
  const m = block.match(re);
  if (!m) return null;
  return m[1]?.trim() ?? null;
}

function safeJsonParse<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function normalizeToClientListing(payload: PaywallWidgetPayload): ClientListing | null {
  // PaywallPreviewCard가 기대하는 listing 최소 필드들을 맞춤
  // (ClientListing 타입이 더 많은 필드를 요구한다면, 그 부분은 프로젝트 타입 정의에 맞게 보강 필요)
  if (!payload) return null;

  const socialDocId =
    typeof payload.socialDocId === 'string' ? payload.socialDocId : undefined;
  const paywallKey =
    typeof payload.paywallKey === 'string' ? payload.paywallKey : undefined;
  const paywallContentDocId =
    typeof payload.paywallContentDocId === 'string'
      ? payload.paywallContentDocId
      : undefined;

  if (!socialDocId || !paywallKey) return null;

  const priceAmount =
    typeof payload.priceAmount === 'number'
      ? payload.priceAmount
      : typeof payload.priceAmount === 'string'
        ? Number(payload.priceAmount)
        : undefined;

  // priceAmount는 UI에서 toComma(Number) 하므로 number로 정규화 권장
  // (NaN 방지)
  const safePriceAmount =
    typeof priceAmount === 'number' && Number.isFinite(priceAmount) ? priceAmount : 0;

  const listing: Partial<ClientListing> = {
    id: payload.id ?? '',
    sourceType: (payload.sourceType as any) ?? 'internalPaywall',
    socialDocId,
    paywallKey,
    paywallContentDocId,
    title: payload.title ?? undefined,
    description: payload.description ?? undefined,
    priceAmount: safePriceAmount as any,
    token: payload.token ?? undefined,
    network: payload.network ?? undefined,
    chain: payload.chain ?? undefined,
    payTo: payload.payTo ?? undefined,
  };

  return listing as ClientListing;
}

interface Props {
  content?: string; // SSE로 누적되는 마크다운 raw 텍스트
  activeAiChat?: ClientAiChat;
  submit?: (content: string, mode: string, activeAiChat?: string) => void;
  className?: string; // 추가 스타일링 클래스
}

export default function FadeInMarkDown({
  content,
  activeAiChat,
  submit,
  className,
}: Props) {
  // NOTE: **'text'** → <strong>'text'</strong> 치환 (사용자 로직 그대로)
  const processedContent = content
    ?.replace(/\*\*'([^']+)'\*\*/g, "<strong>'$1'</strong>")
    ?.replace(/\*\*([^*']+)\*\*/g, '<strong>$1</strong>');

  const blocks = useMemo(
    () => splitMarkdownIntoBlocks(processedContent),
    [processedContent],
  );

  return (
    <div className={cn('space-y-2', className)}>
      {blocks.map((block, idx) => {
        // 1) PAYWALL 블록 감지 → JSON payload 파싱 → PaywallPreviewCard로 치환
        if (isPaywallBlock(block)) {
          const jsonRaw = extractPaywallJson(block);
          const payload = jsonRaw ? safeJsonParse<PaywallWidgetPayload>(jsonRaw) : null;
          const listing = payload ? normalizeToClientListing(payload) : null;
          const preview = payload?.paywallPreview;
          // payload가 유효하면 카드 렌더, 아니면 fallback markdown
          if (listing && submit) {
            return (
              <FadeInOnce key={idx}>
                <PaywallPreviewCard
                  listing={listing}
                  preview={preview}
                  activeAiChat={activeAiChat}
                  submit={submit}
                />
              </FadeInOnce>
            );
          }
        }

        // 2) 기본 마크다운 렌더
        return (
          <FadeInOnce key={idx}>
            <Markdown
              remarkPlugins={[remarkGfm, remarkBreaks]}
              rehypePlugins={[rehypeRaw]}
              components={{
                h1: ({ node, ...props }) => (
                  <h1 className="mt-10 text-2xl font-bold" {...props} />
                ),
                h2: ({ node, ...props }) => (
                  <h2 className="mt-9 text-xl font-semibold" {...props} />
                ),
                h3: ({ node, ...props }) => (
                  <h3 className="mt-8 text-lg font-medium" {...props} />
                ),
                h4: ({ node, ...props }) => (
                  <h3 className="mt-7 text-base font-medium" {...props} />
                ),
                h5: ({ node, ...props }) => (
                  <h3 className="mt-6 text-sm font-medium" {...props} />
                ),
                h6: ({ node, ...props }) => (
                  <h3 className="mt-5 text-xs font-medium" {...props} />
                ),
                p: ({ node, ...props }) => <p className="mt-4" {...props} />,
                ul: ({ node, ...props }) => <ul className="list-disc pl-5" {...props} />,
                ol: ({ node, ...props }) => (
                  <ol className="list-decimal pl-5" {...props} />
                ),
                li: ({ node, ...props }) => <li className="mt-2" {...props} />,
                hr: ({ node, ...props }) => <hr className="my-4 border-t" {...props} />,
                blockquote: ({ node, ...props }) => (
                  <blockquote className="border-l-4 pl-4 italic" {...props} />
                ),
                code: ({ node, ...props }) => (
                  <code className="rounded bg-muted px-2" {...props} />
                ),
                pre: ({ node, ...props }) => (
                  <pre className="mt-2 rounded bg-muted px-3 py-2" {...props} />
                ),
                a: ({ node, ...props }) => <a className="hover:underline" {...props} />,
                img: ({ node, ...props }) => (
                  <img className="h-auto max-w-full" {...props} />
                ),
                table: ({ node, ...props }) => (
                  <table className="min-w-full border-collapse border" {...props} />
                ),
                th: ({ node, ...props }) => (
                  <th className="border p-2 text-left" {...props} />
                ),
                td: ({ node, ...props }) => <td className="border p-2" {...props} />,
                strong: ({ node, ...props }) => (
                  <strong className="font-bold" {...props} />
                ),
              }}
            >
              {block}
            </Markdown>
          </FadeInOnce>
        );
      })}
    </div>
  );
}
