import { useMemo } from 'react';

import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import FadeInMarkDown from './fade-in-mark-down';

interface Props {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  phase?: string;
  thoughts: string;
  delay?: number;
  sideOffset?: number;
  lineClamp?: number;
  children?: React.ReactNode;
}

export default function ThoughtsPreview({
  open,
  onOpenChange,
  phase,
  thoughts,
  delay = 100,
  sideOffset = 16,
  lineClamp = 7,
  children,
}: Props) {
  const { t } = useRootLoaderData();
  const { width } = useSideBarStore();
  const contentWidth = useMemo(() => {
    if (width === 320) return '260px';
    if (width < 520) return `${Math.floor((width * 2) / 3)}px`;
    if (width < 640) return `${Math.floor((width * 3) / 5)}px`;
    if (width < 760) return `${Math.floor((width * 4) / 7)}px`;
    return `${Math.floor((width * 5) / 9)}px`;
  }, [width]);

  return (
    <PreviewCard open={open} onOpenChange={onOpenChange} delay={delay}>
      {children && <PreviewCardTrigger>{children}</PreviewCardTrigger>}
      <PreviewCardContent
        align="start"
        sideOffset={sideOffset}
        style={{ width: contentWidth }}
      >
        {phase && <p className="text-sm text-muted-foreground">{t.sideBar.ai[phase]}</p>}
        <FadeInMarkDown
          content={thoughts}
          className={cn(`line-clamp-${lineClamp}`, { 'mt-[-16px]': !phase })}
        />
      </PreviewCardContent>
    </PreviewCard>
  );
}
