import { cn } from '~/lib/utils';

import {
  ChannelCreateStep,
  useChannelCreateStore,
} from '../../stores/use-channel-create-store';

interface Props {
  className?: string;
}

export default function ChannelCreateStepProgress({ className }: Props) {
  const { createStep } = useChannelCreateStore();

  return (
    <div className={cn('flex gap-2.5', className)}>
      {Object.values(ChannelCreateStep).map((step) => (
        <ChannelCreateStepPoint key={step} isActive={createStep === step} />
      ))}
    </div>
  );
}

function ChannelCreateStepPoint({ isActive }: { isActive: boolean }) {
  return (
    <div
      className={cn(
        'size-2.25 rounded-full bg-foreground/20 transition-[background-color] duration-200 dark:bg-foreground/15',
        {
          'bg-primary/90 dark:bg-primary/90': isActive,
        },
      )}
    />
  );
}
