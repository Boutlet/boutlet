import { Bot, ChartNoAxesCombined, Code2, Network, Radio, Rocket } from 'lucide-react';
import { cn } from 'tailwind-variants';

import { ChannelIcon } from '~/components/icons';
import type { CuratedChannelSlug } from '~/lib/channels/curated-channels';

const categoryIcons = {
  'why-trending': Radio,
  'crypto-research': ChartNoAxesCombined,
  'ai-frontier': Bot,
  'onchain-lounge': Network,
  'indie-launch': Rocket,
  'dev-hub': Code2,
} satisfies Record<CuratedChannelSlug, typeof Radio>;

export function ChannelCategoryIcon({
  slug,
  className,
}: {
  slug: string;
  className?: string;
}) {
  const Icon = Object.hasOwn(categoryIcons, slug)
    ? categoryIcons[slug as CuratedChannelSlug]
    : ChannelIcon;
  return (
    <Icon
      aria-hidden="true"
      strokeWidth={1.75}
      className={cn('size-5 shrink-0', className)}
    />
  );
}
