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
}: {
  block: CodeBlock;
  codeHtmlsById?: Record<string, string>;
  className?: string;
  clip?: PostBlockClip;
  measurement?: boolean;
}) {
  const highlightedHtml = codeHtmlsById?.[block.id];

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
        {highlightedHtml ? (
          <div
            className="post-code-block-shiki font-normal [&_pre]:overflow-visible"
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
        ) : (
          <pre className="m-0 min-w-max p-4 font-mono text-[13.5px] leading-[1.65]">
            <code>{block.code}</code>
          </pre>
        )}
      </PostBlockScrollArea>
    </figure>
  );
}
