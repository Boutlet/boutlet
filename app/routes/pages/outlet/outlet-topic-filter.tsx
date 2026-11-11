import { CheckIcon, XIcon } from 'lucide-react';
import { useState } from 'react';

import { FilterIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import type { OutletFilters } from '~/lib/outlet/outlet.types';

import { outletCopy } from './outlet-copy';

const categories = ['all', 'crypto', 'finance', 'ai', 'society'] as const;
const labels = {
  en: { filter: 'Filters', reset: 'Reset', close: 'Close filters' },
  ko: { filter: '필터', reset: '초기화', close: '필터 닫기' },
  ja: { filter: 'フィルター', reset: 'リセット', close: 'フィルターを閉じる' },
};

export function OutletTopicFilter({
  category,
  language,
  disabled = false,
  onChange,
}: {
  category: OutletFilters['category'];
  language: string;
  disabled?: boolean;
  onChange: (category: OutletFilters['category']) => void;
}) {
  const [open, setOpen] = useState(false);
  const copy = outletCopy(language);
  const ui = labels[language === 'ko' || language === 'ja' ? language : 'en'];
  const filtered = category !== 'all';

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        appearance="outline"
        tone="neutral"
        size="sm"
        disabled={disabled && !open}
        className="h-11 shrink-0 rounded-full px-3 shadow-none t:h-10"
        aria-label={filtered ? `${ui.filter}: ${copy[category]}` : ui.filter}
      >
        <FilterIcon className="size-4" aria-hidden="true" />
        {ui.filter}
        {filtered && (
          <span className="inline-flex size-5 items-center justify-center rounded-full bg-brand-soft text-xs text-brand-text tabular-nums">
            1
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        arrow={null}
        positionerProps={{ collisionPadding: 16 }}
        initialFocus={(interaction) => interaction === 'keyboard'}
        className="max-h-(--available-height) w-100 max-w-[calc(100vw-2rem)] gap-5 overflow-y-auto rounded-2xl p-5"
      >
        <div className="flex items-center gap-2">
          <PopoverTitle className="flex-1 text-base font-semibold">
            {ui.filter}
          </PopoverTitle>
          <Button
            type="button"
            size="sm"
            appearance="ghost"
            tone="neutral"
            disabled={disabled || !filtered}
            className="h-11 px-2 font-normal text-muted-foreground t:h-8"
            onClick={() => onChange('all')}
          >
            {ui.reset}
          </Button>
          <PopoverClose
            type="button"
            appearance="ghost"
            tone="neutral"
            iconOnly
            size="sm"
            aria-label={ui.close}
          >
            <XIcon className="size-4" aria-hidden="true" />
          </PopoverClose>
        </div>
        <fieldset className="min-w-0">
          <legend className="mb-2.5 text-xs text-muted-foreground">{copy.topic}</legend>
          <div className="flex flex-wrap gap-2">
            {categories.map((value) => {
              const selected = category === value;
              return (
                <Button
                  key={value}
                  type="button"
                  appearance={selected ? 'soft' : 'outline'}
                  tone={selected ? 'brand' : 'neutral'}
                  disabled={disabled}
                  aria-pressed={selected}
                  onClick={() => onChange(value)}
                  className={`h-11 rounded-full px-3 text-sm font-medium shadow-none t:h-9 ${selected ? 'border-brand-border' : 'border-border-subtle'}`}
                >
                  {selected && <CheckIcon className="size-3.5" aria-hidden="true" />}
                  {value === 'all' ? copy.allTopics : copy[value]}
                </Button>
              );
            })}
          </div>
        </fieldset>
      </PopoverContent>
    </Popover>
  );
}
