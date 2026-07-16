import { useEffect, useState } from 'react';

import { ToggleGroup, ToggleGroupItem } from '~/components/animate-ui/base/toggle-group';
import useQueries from '~/hooks/use-queries';

import { USER_ACCOUNT_TABS } from '../data/user-account-tabs';
import useUserAccountsLoaderData from '../hooks/use-user-accounts-loader-data';

interface Props {
  className?: string;
}

export default function UserAccountTab({ className }: Props) {
  const { t } = useUserAccountsLoaderData();
  const [queries, setQueries] = useQueries<{
    kind?: string;
  }>();
  const [value, setValue] = useState<string[]>(() => {
    if (queries.kind) return [queries.kind];
    return ['ALL'];
  });
  useEffect(() => {
    if (value.length === 0) {
      setQueries((params) => {
        params.delete('kind');
        return params;
      });
    } else {
      if (value[0] === 'ALL') {
        setQueries((params) => {
          params.delete('kind');
          return params;
        });
      } else {
        setQueries((params) => {
          params.set('kind', value[0]);
          return params;
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  useEffect(() => {
    if (!queries.kind) {
      setValue(['ALL']);
    } else {
      setValue([queries.kind]);
    }
  }, [queries.kind]);

  return (
    <ToggleGroup
      value={value}
      defaultValue={['ALL']}
      onValueChange={(value) => setValue(value)}
      className={className}
      activeClassName="bg-secondary/80"
    >
      {USER_ACCOUNT_TABS.map((option, i) => (
        <ToggleGroupItem
          key={i}
          size="sm"
          value={option.value}
          scaleBounce={false}
          className="h-8 px-3"
          disabled={value[0] === option.value}
        >
          <span className="text-[13px] leading-3.25 font-medium tracking-tight text-accent-foreground/50 [[data-pressed]>&]:text-accent-foreground">
            {t.tabs[option.value]}
          </span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
