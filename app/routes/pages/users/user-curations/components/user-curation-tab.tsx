import { ToggleGroup, ToggleGroupItem } from '~/components/animate-ui/base/toggle-group';
import useQueries from '~/hooks/use-queries';
import type { UserCurationTab as UserCurationTabValue } from '~/lib/api/curation/types/curation.types';

import {
  USER_CURATION_TABS,
  type UserCurationTranslations,
} from '../data/user-curation-tabs';

interface Props {
  t: UserCurationTranslations;
  className?: string;
}

export default function UserCurationTab({ t, className }: Props) {
  const [queries, setQueries] = useQueries<{ tab?: string }>();
  const activeTab: UserCurationTabValue =
    queries.tab === 'transactions' ? 'transactions' : 'positions';

  const handleValueChange = (value: string[]) => {
    const nextTab = value[0] as UserCurationTabValue | undefined;
    if (!nextTab || nextTab === activeTab) return;

    setQueries((params) => {
      if (nextTab === 'positions') {
        params.delete('tab');
      } else {
        params.set('tab', nextTab);
      }
      return params;
    });
  };

  return (
    <ToggleGroup
      value={[activeTab]}
      defaultValue={['positions']}
      onValueChange={handleValueChange}
      className={className}
      activeClassName="bg-secondary/80"
      aria-label={t.menu}
    >
      {USER_CURATION_TABS.map((option) => (
        <ToggleGroupItem
          key={option.value}
          size="sm"
          value={option.value}
          scaleBounce={false}
          className="h-8 px-3"
          disabled={activeTab === option.value}
        >
          <span className="text-[13px] leading-3.25 font-medium tracking-tight text-accent-foreground/50 [[data-pressed]>&]:text-accent-foreground">
            {t.tabs[option.value]}
          </span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
