import { useEffect, useState } from 'react';

import { ToggleGroup, ToggleGroupItem } from '~/components/animate-ui/base/toggle-group';
import useQueries from '~/hooks/use-queries';

import { ERC8004_GROUP_OPTIONS } from '../../data/erc8004-groups';
import useAgentsDiscoverLoaderData from '../../hooks/use-agents-discover-loader-data';

interface Props {
  className?: string;
}

export default function Erc8004Group({ className }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const [queries, setQueries] = useQueries<{
    group?: string;
  }>();
  const [value, setValue] = useState<string[]>(() => {
    if (queries.group) return [queries.group];
    return ['all'];
  });
  useEffect(() => {
    if (value.length === 0) {
      setQueries((params) => {
        params.delete('group');
        return params;
      });
    } else {
      if (value[0] === 'all') {
        setQueries((params) => {
          params.delete('group');
          return params;
        });
      } else {
        setQueries((params) => {
          params.set('group', value[0]);
          return params;
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  useEffect(() => {
    if (!queries.group) {
      setValue(['all']);
    } else {
      setValue([queries.group]);
    }
  }, [queries.group]);

  return (
    <ToggleGroup
      value={value}
      defaultValue={['all']}
      onValueChange={(value) => setValue(value)}
      className={className}
      activeClassName="bg-secondary/80"
    >
      <ToggleGroupItem
        size="sm"
        value="all"
        scaleBounce={false}
        className="h-6.5 px-1.5 @6xl:h-7 @6xl:px-2"
        disabled={value[0] === 'all'}
      >
        <span className="text-[12px] leading-3 font-medium tracking-tighter text-accent-foreground/50 @6xl:text-[13px] @6xl:leading-[13px] @6xl:tracking-tight [[data-pressed]>&]:text-accent-foreground">
          {t.categories.all}
        </span>
      </ToggleGroupItem>
      {ERC8004_GROUP_OPTIONS.map((option, i) => (
        <ToggleGroupItem
          key={i}
          size="sm"
          value={option.value}
          scaleBounce={false}
          className="h-6.5 px-1.5 @6xl:h-7 @6xl:px-2"
          disabled={value[0] === option.value}
        >
          <span className="text-[12px] leading-3 font-medium tracking-tighter text-accent-foreground/50 @6xl:text-[13px] @6xl:leading-[13px] @6xl:tracking-tight [[data-pressed]>&]:text-accent-foreground">
            {t.groups[option.label]}
          </span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
