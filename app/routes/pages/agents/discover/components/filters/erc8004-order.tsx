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
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import { ERC8004_ORDER_OPTIONS } from '../../data/erc8004-order';

interface Props {
  className?: string;
}

export default function Erc8004Order({ className }: Props) {
  const { t } = useRootLoaderData();
  const [queries, setQueries] = useQueries<{ orderBy?: OrderBy }>();

  const options = useMemo(() => {
    return ERC8004_ORDER_OPTIONS.map((o) => ({
      label: t.orderByEmoji[o.label],
      value: o.value,
    }));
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
        {ERC8004_ORDER_OPTIONS.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {t.orderByEmoji[item.label]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
