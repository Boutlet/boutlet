import DOMPurify from 'dompurify';
import { useEffect, useId, useState } from 'react';

import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

const uniqSvgIds = (svg: string, prefix: string) => {
  let out = svg.replace(/id="([^"]+)"/g, (_, id) => `id="${id}-${prefix}"`);
  out = out.replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${id}-${prefix})`);
  out = out.replace(
    /(href|xlink:href)="#([^"]+)"/g,
    (_, attr, id) => `${attr}="#${id}-${prefix}"`,
  );
  return out;
};

interface Props {
  svg: string;
  className?: string;
  replaceViewBox?: boolean;
}

export const SvgRenderer = ({ svg, className, replaceViewBox = true }: Props) => {
  const uid = useId();
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    const processed = replaceViewBox
      ? uniqSvgIds(svg, uid).replace('<svg ', '<svg viewBox="0 0 56 56" ')
      : uniqSvgIds(svg, uid);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHtml(DOMPurify.sanitize(processed));
  }, [svg, uid, replaceViewBox]);

  // DOMPurify는 window/document가 필요하므로 SSR·하이드레이션 전엔 Skeleton
  if (!html) {
    return <Skeleton className={cn('inline-block shrink-0', className)} />;
  }

  return (
    <div
      className={cn(
        'inline-block overflow-hidden [&>svg]:block [&>svg]:h-full [&>svg]:w-full',
        className,
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
