// post-code-block.tsx
import type { CodeBlock } from '~/common/types/post-blocks-v1.types';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useClipboard from '~/hooks/use-clipboard';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

export function PostCodeBlock({
  block,
  codeHtmlsById,
  className,
}: {
  block: CodeBlock;
  codeHtmlsById?: Record<string, string>;
  className?: string;
}) {
  const { t } = useRootLoaderData();
  const { copy, isCopied } = useClipboard(1500);
  const highlightedHtml = codeHtmlsById?.[block.id];

  return (
    <figure
      className={cn(
        'my-3 overflow-hidden rounded-lg border bg-[rgb(247,248,248)] dark:bg-[rgb(31,35,53)]',
        className,
      )}
    >
      {(block.language || block.filename) && (
        <figcaption className="absolute flex w-full items-start justify-between px-4 py-2 text-[13.5px] text-muted-foreground">
          <span className="pt-0.5">{block.language || ''}</span>
          <Tooltip>
            <TooltipTrigger
              render={(props) => (
                <Button
                  {...props}
                  variant="ghost"
                  size="icon-sm-fit"
                  className="relative left-0.5 text-muted-foreground hover:bg-muted/90 hover:text-foreground/90"
                  onClick={(e) => {
                    e.stopPropagation();
                    copy(block.code);
                  }}
                >
                  <CopyCheck isCopied={isCopied} />
                </Button>
              )}
            />
            <TooltipContent>{t.words.copy}</TooltipContent>
          </Tooltip>
        </figcaption>
      )}

      {highlightedHtml ? (
        <div
          className="post-code-block-shiki overflow-x-auto bg-transparent pt-5 font-normal"
          dangerouslySetInnerHTML={{ __html: highlightedHtml }}
        />
      ) : (
        <pre className="mt-5 overflow-x-auto bg-white p-4 text-sm dark:bg-[rgb(31,35,53)]">
          <code>{block.code}</code>
        </pre>
      )}
    </figure>
  );
}
