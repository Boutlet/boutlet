import { useLayoutEffect, useRef, useState } from 'react';

import type { CodeBlock } from '~/common/types/post-blocks-v1.types';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useClipboard from '~/hooks/use-clipboard';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

const DEFAULT_CLAMP_MAX_HEIGHT = 240;

export function PostCodeBlock({
  block,
  codeHtmlsById,
  className,
  clampEnabled = false,
  clampMaxHeight = DEFAULT_CLAMP_MAX_HEIGHT,
}: {
  block: CodeBlock;
  codeHtmlsById?: Record<string, string>;
  className?: string;
  clampEnabled?: boolean;
  clampMaxHeight?: number;
}) {
  const { t } = useRootLoaderData();
  const { copy, isCopied } = useClipboard(1500);
  const highlightedHtml = codeHtmlsById?.[block.id];

  const wrapRef = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el || !clampEnabled) {
      requestAnimationFrame(() => {
        setIsOverflowing(false);
      });
      return;
    }
    const checkOverflow = () => {
      setIsOverflowing(el.scrollHeight > clampMaxHeight);
    };
    checkOverflow();
    const resizeObserver = new ResizeObserver(() => {
      checkOverflow();
    });
    resizeObserver.observe(el);
    const pre = el.querySelector('pre');
    if (pre) {
      resizeObserver.observe(pre);
    }
    return () => {
      resizeObserver.disconnect();
    };
  }, [clampEnabled, clampMaxHeight, block.code, highlightedHtml]);

  const shouldClamp = clampEnabled && isOverflowing;

  return (
    <figure
      className={cn(
        'relative my-3 overflow-hidden rounded-lg border bg-[rgb(247,248,248)] dark:bg-[rgb(31,35,53)]',
        className,
      )}
    >
      {(block.language || block.filename) && (
        <figcaption className="absolute z-1 flex w-full items-start justify-between px-4 py-2 text-[13.5px] text-muted-foreground">
          <span className="pt-0.5 select-none">{block.language || ''}</span>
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
                    e.preventDefault();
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

      <div
        ref={wrapRef}
        className={cn('relative overflow-x-auto', {
          'overflow-y-hidden mask-[linear-gradient(to_bottom,black,black_35%,transparent)]':
            shouldClamp,
        })}
        style={
          shouldClamp
            ? {
                maxHeight: `${clampMaxHeight}px`,
              }
            : undefined
        }
      >
        {highlightedHtml ? (
          <div
            className="post-code-block-shiki bg-transparent pt-5 font-normal"
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
        ) : (
          <pre className="mt-5 overflow-x-auto bg-white p-4 text-sm dark:bg-[rgb(31,35,53)]">
            <code>{block.code}</code>
          </pre>
        )}
      </div>
    </figure>
  );
}
