import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

interface Props {
  className?: string;
}

export default function AgentListHeader({ className }: Props) {
  const { t: _t } = useRootLoaderData();

  return (
    <div
      className={cn(
        'sticky top-0 z-10',
        'flex h-12 items-center justify-between gap-4 bg-input/95 px-2 text-foreground d:bg-input',
        className,
      )}
    >
      <h1 className="pl-1 text-sm font-medium text-foreground/80">Verified Agents</h1>
    </div>
  );
}
