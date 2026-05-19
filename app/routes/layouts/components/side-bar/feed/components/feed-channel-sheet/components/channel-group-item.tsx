import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

interface Props {
  topic: string;
  selected?: boolean;
  onClick?: () => void;
}

export default function ChannelGroupItem({ topic, selected, onClick }: Props) {
  const { t } = useRootLoaderData();

  return (
    <Button
      variant="outline"
      className={cn('transition-[background]', {
        'outline-1! -outline-offset-1!': selected,
      })}
      onClick={onClick}
      aria-selected={selected}
    >
      <p className="truncate overflow-hidden whitespace-nowrap">
        {t.channel.topics[topic]}
      </p>
    </Button>
  );
}
