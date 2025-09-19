import { CgClose } from 'react-icons/cg';

import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';
import type { ClientCollection } from '~/routes/pages/collectibles/types/collections';

interface Props {
  collection: ClientCollection;
  cancel: (collection: ClientCollection) => void;
  className?: string;
}

export default function SelectedCollection({ collection, cancel, className }: Props) {
  return (
    <div
      className={cn(
        'inline-flex h-9 max-w-36 items-center justify-between gap-1 rounded-md border py-2 pr-2 pl-3 t:max-w-52',
        className,
      )}
    >
      <Avatar
        size="xs"
        src={collection.avatar}
        alt={collection.name}
        fallback={collection.name.substring(0, 2).toUpperCase()}
        delay={100}
        className="mr-2 shrink-0"
      />
      <p className="grow-1 truncate overflow-hidden text-base font-semibold whitespace-nowrap">
        {collection.name}
      </p>
      <Button
        className="h-6! shrink-0 px-1!"
        variant="ghost"
        size="sm"
        onClick={() => cancel(collection)}
      >
        <CgClose className="h-4 w-4 text-muted-foreground/80" />
      </Button>
    </div>
  );
}
