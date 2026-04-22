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

import { CRYPTO_ORDER_OPTIONS } from '../../data/crypto-order';
import useCryptoLoaderData from '../../hooks/use-crypto-loader-data';

interface Props {
  className?: string;
}

export default function CryptoOrder({ className }: Props) {
  const { t } = useCryptoLoaderData();
  const [queries, setQueries] = useQueries<{ orderBy?: OrderBy }>();

  const options = useMemo(() => {
    return CRYPTO_ORDER_OPTIONS.map((o) => ({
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
        {CRYPTO_ORDER_OPTIONS.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {t.orderByEmoji[item.label]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
