import { useMemo } from 'react';

import { OrderBy } from '~/common/constants';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import useQueries from '~/hooks/use-queries';
import { cn } from '~/lib/utils';

import useCollectiblesLoaderData from '../hooks/use-collectibles-loader-data';

const OPTIONS = [
  {
    label: OrderBy.TRENDING,
    value: OrderBy.TRENDING,
  },
  {
    label: OrderBy.LOWEST_PRICE,
    value: OrderBy.LOWEST_PRICE,
  },
  {
    label: OrderBy.HIGHEST_PRICE,
    value: OrderBy.HIGHEST_PRICE,
  },
];

interface Props {
  className?: string;
}

export default function CollectibleOrder({ className }: Props) {
  const { t } = useCollectiblesLoaderData();
  const [queries, setQueries] = useQueries<{ orderBy?: OrderBy }>();

  const options = useMemo(() => {
    return OPTIONS.map((o) => ({ label: t.orderByEmoji[o.label], value: o.value }));
  }, [t]);

  return (
    <Select
      items={options}
      defaultValue={queries.orderBy}
      value={queries.orderBy}
      onValueChange={(value: OrderBy) => {
        if (queries.orderBy === value) return;
        setQueries((params) => {
          params.set('orderBy', value);
          return params;
        });
      }}
    >
      <SelectTrigger className={cn('min-w-44', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {OPTIONS.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {t.orderByEmoji[item.label]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
