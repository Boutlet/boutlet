import { CheckIcon, XIcon } from 'lucide-react';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { cn } from 'tailwind-variants';

import { BoutIcon, FilterIcon, PostIcon, SignalIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerPanel,
  DrawerTitle,
  DrawerTrigger,
} from '~/components/ui/primitives/drawer';
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import { MediaQuery } from '~/hooks/use-media-query';
import { useNativeMobileOverlayGate } from '~/hooks/use-native-mobile-overlay-gate';
import { useUiTranslation } from '~/lib/i18n';
import {
  DEFAULT_DISCOVERY_SELECTION,
  DISCOVERY_TOPIC_OPTIONS,
  type DiscoveryFeedSelection,
  type DiscoveryTopicOption,
} from '~/lib/posts/discovery-posts';

type Props = {
  selection: DiscoveryFeedSelection;
  mode?: 'all' | 'post-type';
  topicOptions?: readonly DiscoveryTopicOption[];
  onChange: (patch: Partial<DiscoveryFeedSelection>) => void;
};

const subscribeMobile = (listener: () => void) => {
  const query = window.matchMedia(MediaQuery.MOBILE);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};
const mobileSnapshot = () => window.matchMedia(MediaQuery.MOBILE).matches;
const serverSnapshot = () => false;

function useFilterOptions(
  topicOptions: readonly DiscoveryTopicOption[] = DISCOVERY_TOPIC_OPTIONS,
) {
  const ui = useUiTranslation();
  return {
    types: [
      { value: 'all', label: ui('shared.discoveryAllTypes'), icon: null },
      {
        value: 'post',
        label: ui('shared.discoveryOrdinaryPosts'),
        icon: PostIcon,
      },
      {
        value: 'recruitment',
        label: ui('shared.discoveryRecruitments'),
        icon: BoutIcon,
      },
      {
        value: 'signal',
        label: ui('shared.discoverySignals'),
        icon: SignalIcon,
      },
    ] as const,
    topics: topicOptions.map(({ value, label }) => ({
      value,
      label: ui(label),
    })),
    conditions: [
      { value: 'openOnly', label: ui('shared.discoveryOpenOnly') },
      { value: 'rewardOnly', label: ui('shared.discoveryRewardOnly') },
    ] as const,
  };
}

function filterCount(selection: DiscoveryFeedSelection, mode: Props['mode']) {
  return (
    Number(selection.type !== 'all') +
    (mode === 'all'
      ? Number(selection.topic !== 'all') +
        (selection.type === 'recruitment'
          ? Number(selection.openOnly) + Number(selection.rewardOnly)
          : 0)
      : 0)
  );
}

export function DiscoveryFeedFilters({
  selection,
  onChange,
  mode = 'all',
  topicOptions,
}: Props) {
  const ui = useUiTranslation();
  const [open, setOpen] = useState(false);
  const mobile = useSyncExternalStore(subscribeMobile, mobileSnapshot, serverSnapshot);
  const close = useCallback(() => setOpen(false), []);
  const gate = useNativeMobileOverlayGate(open, close, mobile, {
    navigationScope: 'pathname',
  });
  const count = filterCount(selection, mode);
  const triggerProps = {
    appearance: 'outline' as const,
    tone: 'neutral' as const,
    size: 'sm' as const,
    className: 'h-11 shrink-0 rounded-full px-3 t:h-10',
    'aria-label': count
      ? ui('shared.discoveryFilterCount', { count })
      : ui('shared.discoveryFilters'),
  };
  const trigger = (
    <>
      <FilterIcon className="size-4" aria-hidden="true" />
      <span className="hidden t:inline">{ui('shared.discoveryFilters')}</span>
      {count > 0 && (
        <span className="inline-flex size-5 items-center justify-center rounded-full bg-brand-soft text-xs text-brand-text tabular-nums">
          {count}
        </span>
      )}
    </>
  );
  const reset = (
    <Button
      type="button"
      size="sm"
      appearance="ghost"
      tone="neutral"
      className="h-11 px-2 font-normal text-muted-foreground t:h-8"
      onClick={() => onChange({ ...DEFAULT_DISCOVERY_SELECTION, sort: selection.sort })}
    >
      {ui('explore.reset_ff75b')}
    </Button>
  );
  const body = (
    <DiscoveryFilterChoices
      selection={selection}
      mode={mode}
      onChange={onChange}
      topicOptions={topicOptions}
    />
  );
  const closeIcon = <XIcon className="size-4" aria-hidden="true" />;

  if (mobile) {
    return (
      <Drawer
        open={gate.open}
        onOpenChange={setOpen}
        onOpenChangeComplete={gate.onOpenChangeComplete}
        swipeDirection="down"
      >
        <DrawerTrigger {...triggerProps}>{trigger}</DrawerTrigger>
        <DrawerPanel showCloseButton={false}>
          <div className="mx-auto flex w-full max-w-lg shrink-0 items-center gap-2 px-5 pt-6 pb-4">
            <DrawerTitle className="flex-1">{ui('shared.discoveryFilters')}</DrawerTitle>
            {reset}
            <DrawerClose
              type="button"
              appearance="ghost"
              tone="neutral"
              iconOnly
              size="lg"
              aria-label={ui('shared.close')}
            >
              {closeIcon}
            </DrawerClose>
          </div>
          <DrawerContent>
            <div className="mx-auto w-full max-w-lg px-5 pb-3">{body}</div>
          </DrawerContent>
          <DrawerFooter className="mx-auto w-full max-w-lg">
            <DrawerClose
              type="button"
              appearance="solid"
              tone="neutral"
              size="lg"
              className="w-full"
            >
              {ui('shared.discoveryDone')}
            </DrawerClose>
          </DrawerFooter>
        </DrawerPanel>
      </Drawer>
    );
  }

  return (
    <Popover
      open={gate.open}
      onOpenChange={setOpen}
      onOpenChangeComplete={gate.onOpenChangeComplete}
    >
      <PopoverTrigger {...triggerProps}>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        arrow={null}
        positionerProps={{ collisionPadding: 16 }}
        initialFocus={(interaction) => interaction === 'keyboard'}
        className="max-h-(--available-height) w-100 max-w-[calc(100vw-2rem)] gap-5 overflow-y-auto rounded-2xl p-5"
      >
        <div className="flex items-center gap-2">
          <PopoverTitle className="flex-1 text-base font-semibold">
            {ui('shared.discoveryFilters')}
          </PopoverTitle>
          {reset}
          <PopoverClose
            type="button"
            appearance="ghost"
            tone="neutral"
            iconOnly
            size="sm"
            aria-label={ui('shared.close')}
          >
            {closeIcon}
          </PopoverClose>
        </div>
        {body}
      </PopoverContent>
    </Popover>
  );
}

function DiscoveryFilterChoices({
  selection,
  onChange,
  mode = 'all',
  topicOptions,
}: Props) {
  const ui = useUiTranslation();
  const { types, topics, conditions } = useFilterOptions(topicOptions);
  return (
    <div className="space-y-6">
      <fieldset className="min-w-0">
        <legend className="mb-2.5 text-xs text-muted-foreground">
          {ui('shared.discoveryPostType')}
        </legend>
        <div className="flex flex-wrap gap-2 t:grid t:grid-cols-2">
          {types.map(({ value, label, icon: Icon }) => {
            const selected = selection.type === value;
            return (
              <Button
                key={value}
                type="button"
                appearance={selected ? 'soft' : 'outline'}
                tone={selected ? 'brand' : 'neutral'}
                aria-pressed={selected}
                onClick={() =>
                  onChange({
                    type: value,
                    ...(value !== 'recruitment' && {
                      openOnly: false,
                      rewardOnly: false,
                    }),
                  })
                }
                className={cn(
                  'h-auto min-h-11 rounded-xl px-3 py-2.5 text-sm font-medium shadow-none [&>[data-slot=button-content]]:w-full [&>[data-slot=button-content]]:justify-start',
                  selected ? 'border-brand-border' : 'border-border-subtle',
                )}
              >
                {Icon && (
                  <Icon
                    className={cn('size-4', !selected && 'text-muted-foreground')}
                    aria-hidden="true"
                  />
                )}
                <span className="text-left whitespace-normal">{label}</span>
                <CheckIcon
                  className={cn('ml-auto size-3.5', !selected && 'invisible')}
                  aria-hidden="true"
                />
              </Button>
            );
          })}
        </div>
      </fieldset>
      {mode === 'all' && (
        <fieldset className="min-w-0">
          <legend className="mb-2.5 text-xs text-muted-foreground">
            {ui('shared.discoveryTopic')}
          </legend>
          <div className="flex flex-wrap gap-2">
            {topics.map(({ value, label }) => {
              const selected = selection.topic === value;
              return (
                <Button
                  key={value}
                  type="button"
                  appearance={selected ? 'soft' : 'outline'}
                  tone={selected ? 'brand' : 'neutral'}
                  aria-pressed={selected}
                  onClick={() => onChange({ topic: value })}
                  className={cn(
                    'h-11 rounded-full px-3 text-sm font-medium shadow-none t:h-9',
                    selected ? 'border-brand-border' : 'border-border-subtle',
                  )}
                >
                  {selected && <CheckIcon className="size-3.5" aria-hidden="true" />}
                  {label}
                </Button>
              );
            })}
          </div>
        </fieldset>
      )}
      {mode === 'all' && selection.type === 'recruitment' && (
        <fieldset className="min-w-0 border-t border-border-subtle pt-4">
          <legend className="float-left mb-2.5 w-full text-xs text-muted-foreground">
            {ui('shared.discoveryRecruitmentConditions')}
          </legend>
          <div className="clear-both flex flex-wrap gap-2">
            {conditions.map(({ value, label }) => (
              <Button
                key={value}
                type="button"
                appearance={selection[value] ? 'soft' : 'outline'}
                tone={selection[value] ? 'brand' : 'neutral'}
                aria-pressed={selection[value]}
                onClick={() => onChange({ [value]: !selection[value] })}
                className={cn(
                  'h-11 rounded-lg px-3 text-sm font-normal shadow-none t:h-10',
                  selection[value] ? 'border-brand-border' : 'border-border-subtle',
                )}
              >
                <span
                  className={cn(
                    'flex size-4 items-center justify-center rounded-sm border',
                    selection[value]
                      ? 'border-brand-text bg-brand-text text-surface'
                      : 'border-border-strong',
                  )}
                  aria-hidden="true"
                >
                  {selection[value] && <CheckIcon className="size-3" />}
                </span>
                {label}
              </Button>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

export function DiscoveryFeedFilterSummary({
  selection,
  onChange,
  mode = 'all',
  topicOptions,
}: Props) {
  const ui = useUiTranslation();
  const { types, topics, conditions } = useFilterOptions(topicOptions);
  const active: {
    key: keyof DiscoveryFeedSelection;
    label: string;
    clear: Partial<DiscoveryFeedSelection>;
  }[] = [];
  if (selection.type !== 'all') {
    active.push({
      key: 'type',
      label: types.find(({ value }) => value === selection.type)!.label,
      clear: { type: 'all', openOnly: false, rewardOnly: false },
    });
  }
  if (mode === 'all') {
    if (selection.topic !== 'all') {
      active.push({
        key: 'topic',
        label: topics.find(({ value }) => value === selection.topic)!.label,
        clear: { topic: 'all' },
      });
    }
    if (selection.type === 'recruitment') {
      conditions.forEach(({ value, label }) => {
        if (selection[value])
          active.push({ key: value, label, clear: { [value]: false } });
      });
    }
  }
  if (!active.length) return null;
  return (
    <div
      role="group"
      aria-label={ui('shared.discoveryAppliedFilters')}
      className="flex min-w-0 flex-wrap gap-x-2 gap-y-1 pt-2"
    >
      {active.map(({ key, label, clear }) => (
        <Button
          key={key}
          type="button"
          appearance="ghost"
          tone="neutral"
          size="sm"
          aria-label={ui('shared.discoveryRemoveFilter', { label })}
          onClick={() => onChange(clear)}
          className="h-11 gap-1.5 rounded-lg px-2 font-normal text-muted-foreground hover:text-foreground t:h-7"
        >
          {label}
          <XIcon className="size-3" aria-hidden="true" />
        </Button>
      ))}
    </div>
  );
}
