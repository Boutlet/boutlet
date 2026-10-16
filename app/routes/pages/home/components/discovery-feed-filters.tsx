import { SlidersHorizontal } from 'lucide-react';

import { Button } from '~/components/ui/primitives/button';
import { Checkbox } from '~/components/ui/primitives/checkbox';
import {
  Popover,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import {
  Select,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/primitives/select';
import { EXPLORE_CATEGORIES } from '~/lib/explore/explore.types';
import { useUiTranslation } from '~/lib/i18n';
import {
  DEFAULT_DISCOVERY_SELECTION,
  type DiscoveryFeedSelection,
} from '~/lib/posts/discovery-posts';

export function DiscoveryFeedFilters({
  selection,
  onChange,
}: {
  selection: DiscoveryFeedSelection;
  onChange: (patch: Partial<DiscoveryFeedSelection>) => void;
}) {
  const ui = useUiTranslation();
  const types = [
    { value: 'all', label: ui('shared.discoveryAllTypes') },
    { value: 'post', label: ui('shared.discoveryOrdinaryPosts') },
    { value: 'recruitment', label: ui('shared.discoveryRecruitments') },
    { value: 'signal', label: ui('shared.discoverySignals') },
  ];
  const topics = EXPLORE_CATEGORIES.map(({ value, label }) => ({
    value,
    label: ui(label),
  }));
  const count =
    Number(selection.type !== 'all') +
    Number(selection.topic !== 'all') +
    Number(selection.openOnly) +
    Number(selection.rewardOnly);
  return (
    <Popover>
      <PopoverTrigger
        appearance="outline"
        tone="neutral"
        size="sm"
        className="h-10 shrink-0 rounded-full px-3"
        aria-label={ui('shared.discoveryFilters')}
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">{ui('shared.discoveryFilters')}</span>
        {count > 0 && <span className="text-xs">{count}</span>}
      </PopoverTrigger>
      <PopoverPortal>
        <PopoverPositioner align="start" sideOffset={8}>
          <PopoverPopup className="w-72 max-w-[calc(100vw-2rem)] space-y-4 p-4">
            <div className="flex items-center justify-between gap-3">
              <PopoverTitle className="text-sm font-semibold">
                {ui('shared.discoveryFilters')}
              </PopoverTitle>
              <Button
                size="sm"
                appearance="ghost"
                tone="neutral"
                onClick={() =>
                  onChange({ ...DEFAULT_DISCOVERY_SELECTION, sort: selection.sort })
                }
              >
                {ui('explore.reset_ff75b')}
              </Button>
            </div>
            <FilterSelect
              label={ui('shared.discoveryPostType')}
              value={selection.type}
              items={types}
              onChange={(type) =>
                onChange({ type: type as DiscoveryFeedSelection['type'] })
              }
            />
            <FilterSelect
              label={ui('shared.discoveryTopic')}
              value={selection.topic}
              items={topics}
              onChange={(topic) =>
                onChange({ topic: topic as DiscoveryFeedSelection['topic'] })
              }
            />
            {selection.type === 'recruitment' && (
              <div className="space-y-3 border-t border-border-subtle pt-4">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox
                    checked={selection.openOnly}
                    onCheckedChange={(openOnly) => onChange({ openOnly })}
                  />
                  {ui('shared.discoveryOpenOnly')}
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox
                    checked={selection.rewardOnly}
                    onCheckedChange={(rewardOnly) => onChange({ rewardOnly })}
                  />
                  {ui('shared.discoveryRewardOnly')}
                </label>
              </div>
            )}
          </PopoverPopup>
        </PopoverPositioner>
      </PopoverPortal>
    </Popover>
  );
}
function FilterSelect({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: string;
  items: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <span className="block text-xs text-muted-foreground">{label}</span>
      <Select
        value={value}
        items={items}
        onValueChange={(next) => {
          if (next) onChange(next);
        }}
      >
        <SelectTrigger size="sm" aria-label={label} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectPortal>
          <SelectPositioner align="start" alignItemWithTrigger={false} sideOffset={6}>
            <SelectPopup>
              <SelectList>
                {items.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    <SelectItemText>{item.label}</SelectItemText>
                    <SelectItemIndicator />
                  </SelectItem>
                ))}
              </SelectList>
            </SelectPopup>
          </SelectPositioner>
        </SelectPortal>
      </Select>
    </div>
  );
}
