/* eslint-disable jsx-a11y/anchor-has-content */
/* eslint-disable jsx-a11y/alt-text */
/* eslint-disable jsx-a11y/heading-has-content */
import Markdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';

import { cn } from '~/lib/utils';

interface Props {
  content: string;
  className?: string;
}

/** 번호 목록 항목 아래 빈 줄 뒤에 오는 불릿을 중첩 목록으로 파싱되도록 들여씁니다. */
function normalizeNestedListIndentation(content: string): string {
  const lines = content.split('\n');
  const result: string[] = [];
  let pendingOrderedListItem = false;
  let inOrderedSublist = false;
  let inFence = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      inFence = !inFence;
      pendingOrderedListItem = false;
      inOrderedSublist = false;
      result.push(line);
      continue;
    }

    if (inFence) {
      result.push(line);
      continue;
    }

    if (/^\d+\.\s/.test(trimmed)) {
      pendingOrderedListItem = true;
      inOrderedSublist = false;
      result.push(line);
      continue;
    }

    if (trimmed === '') {
      result.push(line);
      continue;
    }

    if (/^[-*]\s/.test(trimmed) && !/^\s/.test(line)) {
      if (pendingOrderedListItem || inOrderedSublist) {
        result.push(`   ${line}`);
        inOrderedSublist = true;
        continue;
      }
    }

    pendingOrderedListItem = false;
    inOrderedSublist = false;
    result.push(line);
  }

  return result.join('\n');
}

export default function MarkDown({ content, className }: Props) {
  // NOTE: **'text'** 형태의 문자열은 파서가 체크하지 못하므로 <strong>'text'</strong>로 변환
  const processedContent = normalizeNestedListIndentation(content)
    .replace(/\*\*'([^']+)'\*\*/g, "<strong>'$1'</strong>")
    .replace(/\*\*([^*']+)\*\*/g, '<strong>$1</strong>');

  return (
    <div
      className={cn(
        '[&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6',
        '[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6',
        '[&_li]:mt-1',
        '[&_li>ol]:mt-2 [&_li>ul]:mt-2',
        className,
      )}
    >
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
          img: ({ node, ...props }) => <img className="h-auto max-w-full" {...props} />,
          table: ({ node, ...props }) => (
            <table className="mt-2 min-w-full border-collapse border" {...props} />
          ),
          th: ({ node, ...props }) => <th className="border p-2 text-left" {...props} />,
          td: ({ node, ...props }) => <td className="border p-2" {...props} />,
          strong: ({ node, ...props }) => <strong className="font-bold" {...props} />,
        }}
      >
        {processedContent}
      </Markdown>
    </div>
  );
}
