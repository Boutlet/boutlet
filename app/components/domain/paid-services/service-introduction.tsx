import { ChevronDown, ChevronUp } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import { PostDocumentRenderer } from '~/components/domain/post/renderer/post-document-renderer';
import { Button } from '~/components/ui/primitives/button';
import { serviceDetailCopy } from '~/lib/paid-services/detail-copy';
import type { ServiceDto } from '~/lib/paid-services/types';
import { normalizeLocale } from '~/lib/utils';

import styles from './service-detail.module.css';

type Props = {
  introduction: NonNullable<ServiceDto['introduction']>;
  language: string;
  collapsible?: boolean;
  showOriginal?: boolean;
};

/** The version selected by the buyer, seller or reviewer owns both the document and its assets. */
export function ServiceIntroduction(props: Props) {
  return (
    <IntroductionBody key={props.introduction.contentHash + props.language} {...props} />
  );
}

function IntroductionBody({
  introduction,
  language,
  collapsible = false,
  showOriginal = false,
}: Props) {
  const contentId = useId();
  const clip = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const text = serviceDetailCopy(language);
  useLayoutEffect(() => {
    const frame = clip.current;
    const content = body.current;
    if (!collapsible || !frame || !content) return;
    const disabled = new Set<HTMLElement>();
    function restore() {
      disabled.forEach((node) => {
        node.inert = false;
      });
      disabled.clear();
    }
    function measure() {
      if (!frame || !content) return;
      const limit = Number.parseFloat(
        getComputedStyle(frame).getPropertyValue('--intro-limit'),
      );
      const { top, height } = content.getBoundingClientRect();
      const overflowing = height > limit + 1;
      setTruncated(overflowing);
      restore();
      if (!expanded && overflowing) {
        // Hide only clipped controls/blocks from focus; visible links remain usable.
        const edge = top + limit;
        for (const node of content.querySelectorAll<HTMLElement>(
          '[data-post-block-id],a,button,input,video,iframe,[tabindex]',
        )) {
          if (node.closest('[inert]')) continue;
          const rect = node.getBoundingClientRect();
          if (
            node.matches('[data-post-block-id]') ? rect.top >= edge : rect.bottom > edge
          ) {
            node.inert = true;
            disabled.add(node);
          }
        }
      }
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    observer.observe(frame);
    const children = new MutationObserver(measure);
    children.observe(content, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      children.disconnect();
      restore();
    };
  }, [collapsible, expanded, showOriginal]);
  return (
    <div>
      <div
        id={contentId}
        ref={clip}
        className={collapsible ? styles.fold : undefined}
        data-collapsed={(collapsible && !expanded) || undefined}
        data-truncated={truncated || undefined}
      >
        <PostDocumentRenderer
          document={introduction.structure}
          assets={introduction.assets}
          bodyRef={body}
          translation={{
            byBlockId: introduction.i18nByBlockId,
            locale: showOriginal ? null : normalizeLocale(language),
            postLang: introduction.sourceLocale,
          }}
          presentation={{ variant: 'article' }}
        />
      </div>
      {collapsible && truncated && (
        <Button
          type="button"
          appearance="outline"
          tone="neutral"
          className={cn('mt-4 w-full border-border/80', { 'mt-10': expanded })}
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? text.collapse : text.expand}
          {expanded ? (
            <ChevronUp aria-hidden="true" />
          ) : (
            <ChevronDown aria-hidden="true" />
          )}
        </Button>
      )}
    </div>
  );
}
