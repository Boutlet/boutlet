import DOMPurify from 'dompurify';

import { cn } from '~/lib/utils';

interface Props {
  svg: string;
  className?: string;
}

export const SvgRenderer = ({ svg, className }: Props) => {
  return (
    <div
      className={cn(
        'inline-block overflow-hidden [&>svg]:block [&>svg]:h-full [&>svg]:w-full',
        className,
      )}
      dangerouslySetInnerHTML={{
        __html: DOMPurify.sanitize(svg.replace('<svg ', '<svg viewBox="0 0 56 56" ')),
      }}
    />
  );
};
