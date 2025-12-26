/* eslint-disable jsx-a11y/anchor-has-content */
/* eslint-disable jsx-a11y/alt-text */
/* eslint-disable jsx-a11y/heading-has-content */
import Markdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';

interface Props {
  content: string;
  className?: string;
}

export default function MarkDown({ content, className }: Props) {
  // NOTE: **'text'** 형태의 문자열은 파서가 체크하지 못하므로 <strong>'text'</strong>로 변환
  const processedContent = content
    .replace(/\*\*'([^']+)'\*\*/g, "<strong>'$1'</strong>")
    .replace(/\*\*([^*']+)\*\*/g, '<strong>$1</strong>');

  return (
    <div className={className}>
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
          ol: ({ node, ...props }) => <ol className="list-decimal pl-5" {...props} />,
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
