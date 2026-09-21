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
import { useUiTranslation } from '~/lib/i18n';

import { usePostCodeHighlight } from '../hooks/use-post-code-highlight';
import { type PostBlockClip, PostBlockScrollArea } from './post-block-scroll-area';

function CopyCodeButton({ code }: { code: string }) {
  const ui = useUiTranslation();
  const { copy, isCopied } = useClipboard(1500);
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            appearance="ghost"
            tone="neutral"
            size="xs"
            iconOnly
            aria-label={
              isCopied ? ui('posts.codeCopied_e6704') : ui('posts.copyCode_89d0b')
            }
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
      <TooltipContent>
        {isCopied ? ui('posts.copied_346df') : ui('posts.copy_a55b1')}
      </TooltipContent>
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
  const ui = useUiTranslation();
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
        label={ui('posts.code_e94a0')}
        measurement={measurement}
        header={
          <div className="flex h-10 min-w-0 items-center justify-between gap-3 border-b border-border px-3 text-xs text-muted-foreground">
            <span className="min-w-0 truncate">
              {block.filename || block.language || ui('posts.code_e94a0')}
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
