import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';
// import useDiscoverLoaderData from '~/routes/pages/collectibles/discover/hooks/use-discover-loader-data';

interface Props {
  group: string;
  selected?: boolean;
  onClick?: () => void;
}

export default function ChannelGroupItem({ group, selected, onClick }: Props) {
  // const { t } = useDiscoverLoaderData();

  return (
    <Button
      variant="outline"
      className={cn('transition-[background]', {
        'outline-1! -outline-offset-1!': selected,
      })}
      onClick={onClick}
    >
      <p className="truncate overflow-hidden whitespace-nowrap">{group}</p>
    </Button>
  );
}
