/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import type { Input as BaseInput } from '@base-ui-components/react/input';
import { XIcon } from 'lucide-react';
import type { BaseUIEvent } from 'node_modules/@base-ui-components/react/esm/utils/types';
import { useRef } from 'react';
import { FiSearch } from 'react-icons/fi';

import { cn } from '~/lib/utils';

import { Input } from './input';

interface Props
  extends Exclude<
    React.ComponentProps<typeof BaseInput>,
    'leadingIcon' | 'trailingIcon'
  > {}

export default function SearchInput({ onChange, className, ...props }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const handleClear = () => {
    if (ref.current) {
      ref.current.value = '';
      const syntheticEvent = {
        target: ref.current,
        currentTarget: ref.current,
      } as BaseUIEvent<React.ChangeEvent<HTMLInputElement>>;
      onChange(syntheticEvent);
      ref.current.focus();
    }
  };

  return (
    <Input
      ref={ref}
      leadingIcon={<FiSearch className="w-4" />}
      trailingIcon={
        ref.current?.value && (
          <span className="p-1" onClick={handleClear}>
            <XIcon className="size-3" />
          </span>
        )
      }
      onChange={onChange}
      className={cn(
        'pr-2 pl-9 transition-[padding] duration-75',
        { 'pr-7': ref.current?.value },
        className,
      )}
      {...props}
    />
  );
}
