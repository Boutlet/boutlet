import { useMemo } from 'react';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import { cn } from '~/lib/utils';

interface Props {
  name: string;
  sizes: string[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}

export default function GenContentSelect({
  name,
  sizes,
  defaultValue,
  value,
  onValueChange,
  className,
}: Props) {
  const options = useMemo(() => {
    return sizes.map((size) => ({
      label: size,
      value: size,
    }));
  }, [sizes]);

  return (
    <Select
      name={name}
      items={options}
      defaultValue={defaultValue ?? options[0].value}
      value={value}
      onValueChange={onValueChange}
    >
      <SelectTrigger className={cn('h-8! min-w-22 px-2', className)}>
        <SelectValue className="text-xs" />
      </SelectTrigger>
      <SelectContent className="min-w-22">
        {options.map((item) => (
          <SelectItem
            key={item.value}
            value={item.value}
            className="h-8 px-1 text-xs"
            iconClassName="size-3.5"
          >
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
