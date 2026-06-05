import { useEffect, useState } from 'react';

import { ToggleGroup, ToggleGroupItem } from '~/components/animate-ui/base/toggle-group';
import useQueries from '~/hooks/use-queries';

import useChannelMembersLoaderData from '../../hooks/use-channel-members-loader-data';
import { CHANNEL_MEMBERS_TABS } from '../data/channel-members-tabs';

interface Props {
  className?: string;
}

export default function ChannelMembersTab({ className }: Props) {
  const { t } = useChannelMembersLoaderData();
  const [queries, setQueries] = useQueries<{
    status?: string;
  }>();
  const [value, setValue] = useState<string[]>(() => {
    if (queries.status) return [queries.status];
    return ['ACTIVE'];
  });
  useEffect(() => {
    if (value.length === 0) {
      setQueries((params) => {
        params.delete('status');
        return params;
      });
    } else {
      if (value[0] === 'ACTIVE') {
        setQueries((params) => {
          params.delete('status');
          return params;
        });
      } else {
        setQueries((params) => {
          params.set('status', value[0]);
          return params;
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  useEffect(() => {
    if (!queries.status) {
      setValue(['ACTIVE']);
    } else {
      setValue([queries.status]);
    }
  }, [queries.status]);

  return (
    <ToggleGroup
      value={value}
      defaultValue={['ACTIVE']}
      onValueChange={(value) => setValue(value)}
      className={className}
      activeClassName="bg-secondary/80"
    >
      {CHANNEL_MEMBERS_TABS.map((option, i) => (
        <ToggleGroupItem
          key={i}
          size="sm"
          value={option.value}
          scaleBounce={false}
          className="h-8 px-3"
          disabled={value[0] === option.value}
        >
          <span className="text-[13px] leading-3.25 font-medium tracking-tight text-accent-foreground/50 [[data-pressed]>&]:text-accent-foreground">
            {t.members.tabs[option.value]}
          </span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
