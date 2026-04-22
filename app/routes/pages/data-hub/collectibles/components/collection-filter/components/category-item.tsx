import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

import useCollectiblesLoaderData from '../../../hooks/use-collectibles-loader-data';

interface Props {
  category: string;
  toggleSelect: (category: string) => void;
  selected?: boolean;
}

export default function CategoryItem({ category, toggleSelect, selected }: Props) {
  const { t } = useCollectiblesLoaderData();

  return (
    <Button
      variant="outline"
      className={cn('transition-[background]', {
        'outline-1! -outline-offset-1!': selected,
      })}
      onClick={() => toggleSelect(category)}
    >
      <p className="truncate overflow-hidden whitespace-nowrap">
        {t.categories[category]}
      </p>
    </Button>
  );
}
