import DOMPurify from 'dompurify';
import { useId } from 'react';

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
}

export const SvgRenderer = ({ svg, className }: Props) => {
  const uid = useId();

  return (
    <div
      className={cn(
        'inline-block overflow-hidden [&>svg]:block [&>svg]:h-full [&>svg]:w-full',
        className,
      )}
      dangerouslySetInnerHTML={{
        __html: DOMPurify.sanitize(
          uniqSvgIds(svg, uid).replace('<svg ', '<svg viewBox="0 0 56 56" '),
        ),
      }}
    />
  );
};
