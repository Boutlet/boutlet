import { CgClose } from 'react-icons/cg';

import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';
import useDiscoverLoaderData from '~/routes/pages/collectibles/discover/hooks/use-discover-loader-data';

interface Props {
  category: string;
  cancel: (category: string) => void;
  className?: string;
}

export default function SelectedCategory({ category, cancel, className }: Props) {
  const { t } = useDiscoverLoaderData();

  return (
    <div
      className={cn(
        'inline-flex h-9 max-w-36 items-center justify-between gap-1 rounded-md border py-2 pr-2 pl-3 t:max-w-52',
        className,
      )}
    >
      <p className="grow-1 truncate overflow-hidden text-base font-semibold whitespace-nowrap">
        {t.categories[category]}
      </p>
      <Button
        className="h-6! shrink-0 px-1!"
        variant="ghost"
        size="sm"
        onClick={() => cancel(category)}
      >
        <CgClose className="h-4 w-4 text-muted-foreground/80" />
      </Button>
    </div>
  );
}
