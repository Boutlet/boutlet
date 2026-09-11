import { cn } from 'tailwind-variants';

import type { CodeBlock } from '~/common/types/post-blocks-v1.types';
import CopyCheck from '~/components/icons/animated/copy-check';
import { Button } from '~/components/ui/primitives/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '~/components/ui/primitives/tooltip';
import useClipboard from '~/hooks/use-clipboard';

import { usePostCodeHighlight } from '../hooks/use-post-code-highlight';
import { type PostBlockClip, PostBlockScrollArea } from './post-block-scroll-area';

function CopyCodeButton({ code }: { code: string }) {
  const { copy, isCopied } = useClipboard(1500);
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            appearance="ghost"
            tone="neutral"
            size="xs"
            aria-label={isCopied ? '코드를 복사했습니다' : '코드 복사'}
            className="size-7 p-0"
            onClick={(event) => {
              event.stopPropagation();
              event.preventDefault();
              void copy(code);
            }}
          >
            <CopyCheck isCopied={isCopied} />
          </Button>
        }
      />
      <TooltipContent>{isCopied ? '복사했습니다' : '복사'}</TooltipContent>
    </Tooltip>
  );
}

export function PostCodeBlock({
  block,
  codeHtmlsById,
  className,
  clip,
  measurement = false,
  highlight = true,
}: {
  block: CodeBlock;
  codeHtmlsById?: Record<string, string>;
  className?: string;
  clip?: PostBlockClip;
  measurement?: boolean;
  highlight?: boolean;
}) {
  const { contentRef, html, source } = usePostCodeHighlight({
    code: block.code,
    language: block.language,
    serverHtml: codeHtmlsById?.[block.id],
    enabled: highlight,
    measurement,
  });

  return (
    <figure
      className={cn(
        'my-3 overflow-hidden rounded-xl border border-border bg-surface text-foreground',
        className,
      )}
    >
      <PostBlockScrollArea
        clip={clip}
        label="코드"
        measurement={measurement}
        header={
          <div className="flex h-10 min-w-0 items-center justify-between gap-3 border-b border-border px-3 text-xs text-muted-foreground">
            <span className="min-w-0 truncate">
              {block.filename || block.language || '코드'}
            </span>
            {!measurement && <CopyCodeButton code={block.code} />}
          </div>
        }
      >
        <div
          ref={contentRef}
          className="post-code-content"
          data-highlight-source={source}
        >
          {html ? (
            <div dangerouslySetInnerHTML={{ __html: html }} />
          ) : (
            <pre>
              <code>{block.code}</code>
            </pre>
          )}
        </div>
      </PostBlockScrollArea>
    </figure>
  );
}
