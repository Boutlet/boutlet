import {
  type ComponentProps,
  type ReactNode,
  useId,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { cn } from 'tailwind-variants';

import { sanitizeSvg } from './sanitize-svg';

const subscribe = () => () => {};
const serverSnapshot = () => null;

type SvgRendererProps = Omit<
  ComponentProps<'div'>,
  'children' | 'dangerouslySetInnerHTML'
> & {
  svg: string;
  fallback?: ReactNode;
};

/** Native SVG with isolated definitions; SSR and the first hydration render use the same fallback. */
export function SvgRenderer({
  svg,
  className,
  fallback = null,
  ...props
}: SvgRendererProps) {
  const instanceId = useId();
  const html = useMemo(() => sanitizeSvg(svg, instanceId), [svg, instanceId]);
  const sanitized = useSyncExternalStore(subscribe, () => html, serverSnapshot);
  const wrapperClass = cn(
    'inline-block shrink-0 overflow-hidden [&>svg]:block [&>svg]:size-full',
    className,
  );

  return sanitized ? (
    <div
      aria-hidden="true"
      {...props}
      className={wrapperClass}
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  ) : (
    <div aria-hidden="true" {...props} className={wrapperClass}>
      {fallback}
    </div>
  );
}
