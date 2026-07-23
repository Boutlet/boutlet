import { cn } from '~/lib/utils';
import type { PostI18nLocale } from '~/routes/layouts/components/post/renderer/types/post-renderer.types';

interface Props {
  /** URL 다국어 경로 locale (있으면 쿠키 언어보다 우선) */
  locale?: PostI18nLocale | null;
  className?: string;
}

export default function PostPremiumPaywall({ locale, className }: Props) {
  return <div className={cn('w-full', className)}>{locale}</div>;
}
