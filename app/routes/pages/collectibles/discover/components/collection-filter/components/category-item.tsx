import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';
import useDiscoverLoaderData from '~/routes/pages/collectibles/discover/hooks/use-discover-loader-data';

interface Props {
  category: string;
  toggleSelect: (category: string) => void;
  selected?: boolean;
}

export default function CategoryItem({ category, toggleSelect, selected }: Props) {
  const { t } = useDiscoverLoaderData();

  return (
    <Button
      variant="outline"
      className={cn('transition-[background]', {
        'outline-1! outline-offset-[-1px]!': selected,
      })}
      onClick={() => toggleSelect(category)}
    >
      <p className="truncate overflow-hidden whitespace-nowrap">
        {t.categories[category]}
      </p>
    </Button>
  );
}
