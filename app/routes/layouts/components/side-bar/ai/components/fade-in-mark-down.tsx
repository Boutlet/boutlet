/* eslint-disable jsx-a11y/anchor-has-content */
/* eslint-disable jsx-a11y/alt-text */
/* eslint-disable jsx-a11y/heading-has-content */
import { useEffect, useMemo, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';

import { cn } from '~/lib/utils';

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
  // 남은 버퍼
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
    // 마운트 직후 한 번만 트리거
    if (!didMount.current) {
      didMount.current = true;
      // 다음 프레임에서 opacity 전환 시작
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

interface Props {
  content?: string; // SSE로 누적되는 마크다운 raw 텍스트
  className?: string; // 추가 스타일링 클래스
}

export default function FadeInMarkDown({ content, className }: Props) {
  // NOTE: **'text'** → <strong>'text'</strong> 치환 (사용자 로직 그대로)
  const processedContent = content
    ?.replace(/\*\*'([^']+)'\*\*/g, "<strong>'$1'</strong>")
    ?.replace(/\*\*([^*']+)\*\*/g, '<strong>$1</strong>');

  // 1) 블록화: append-only 스트림이므로 index key만으로도 안전
  const blocks = useMemo(
    () => splitMarkdownIntoBlocks(processedContent),
    [processedContent],
  );

  return (
    <div className={cn('space-y-2', className)}>
      {blocks.map((block, idx) => {
        // 2) 새로 추가된 블록은 처음 마운트되며 FadeInOnce가 동작
        // 3) 마지막 블록은 SSE로 계속 늘어날 수 있지만, key가 유지되어 재-애니메이션은 없음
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
