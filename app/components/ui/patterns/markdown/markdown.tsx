import ReactMarkdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import { cn } from 'tailwind-variants';

export type MarkdownProps = {
  content: string;
  className?: string;
};

/** Render Markdown/GFM with Boutlet typography; raw HTML is not executed. */
export function Markdown({ content, className }: MarkdownProps) {
  return (
    <div
      className={cn(
        'min-w-0 text-base leading-7 wrap-anywhere text-foreground/85',
        '[&>:first-child]:mt-0 [&>:last-child]:mb-0',
        '[&_h1]:mt-10 [&_h1]:mb-6 [&_h1]:text-3xl [&_h1]:leading-snug [&_h1]:font-bold',
        '[&_h2]:mt-10 [&_h2]:mb-4 [&_h2]:text-xl [&_h2]:font-semibold',
        '[&_h3]:mt-8 [&_h3]:mb-3 [&_h3]:text-lg [&_h3]:font-semibold',
        '[&_h4]:mt-6 [&_h4]:mb-3 [&_h4]:font-semibold',
        '[&_h5]:mt-5 [&_h5]:mb-2 [&_h5]:text-sm [&_h5]:font-semibold',
        '[&_h6]:mt-4 [&_h6]:mb-2 [&_h6]:text-sm [&_h6]:font-semibold',
        '[&_h1]:text-foreground [&_h2]:text-foreground [&_h3]:text-foreground',
        '[&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-4',
        '[&_li]:my-1.5 [&_li>p]:my-2 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6',
        '[&_li>ol]:my-2 [&_li>ul]:my-2',
        '[&_hr]:my-8 [&_hr]:border-border-subtle',
        '[&_blockquote]:my-5 [&_blockquote]:border-l-2 [&_blockquote]:border-border-strong [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground',
        '[&_a]:text-brand-text [&_a]:underline [&_a]:decoration-brand-text/40 [&_a]:underline-offset-4 hover:[&_a]:decoration-brand-text',
        '[&_a]:rounded-sm [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_a:focus-visible]:outline-ring',
        '[&_strong]:font-semibold [&_strong]:text-foreground',
        '[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-sm',
        '[&_pre]:my-5 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-muted [&_pre]:p-4 [&_pre_code]:bg-transparent [&_pre_code]:p-0',
        '[&_img]:my-5 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-xl',
        '[&_th]:border-b [&_th]:border-border-subtle [&_th]:bg-muted [&_th]:px-4 [&_th]:py-3 [&_th]:text-left [&_th]:font-semibold',
        '[&_td]:border-t [&_td]:border-border-subtle [&_td]:px-4 [&_td]:py-3',
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        skipHtml
        components={{
          table: ({ children }) => (
            <div className="my-5 overflow-x-auto rounded-xl border border-border-subtle">
              <table className="w-full border-collapse text-sm">{children}</table>
            </div>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
