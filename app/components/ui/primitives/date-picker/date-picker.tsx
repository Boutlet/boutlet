import { CalendarDaysIcon } from 'lucide-react';
import { type AriaAttributes, useId, useRef, useState } from 'react';
import { DayPicker, type DayPickerProps } from 'react-day-picker';
import { enUS, ja, ko } from 'react-day-picker/locale';
import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';
import { Input, inputVariants } from '~/components/ui/primitives/input';
import {
  Popover,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';

import {
  combineDateTimeInZone,
  formatCalendarDate,
  parseCalendarDate,
  readDateTimeInZone,
} from './date-picker-value';

function pickerCopy(language: string) {
  return language.startsWith('ko')
    ? {
        choose: '날짜 선택',
        today: '오늘',
        clear: '날짜 지우기',
        time: '시간 (UTC)',
        utc: 'UTC 기준',
        invalid: '날짜를 다시 선택하세요',
        invalidTime: '이 시간대에 존재하지 않는 시각이에요. 시간을 다시 선택해 주세요.',
      }
    : language.startsWith('ja')
      ? {
          choose: '日付を選択',
          today: '今日',
          clear: '日付をクリア',
          time: '時刻 (UTC)',
          utc: 'UTC 基準',
          invalid: '日付を選び直してください',
          invalidTime: 'この時間帯に存在しない時刻です。時刻を選び直してください。',
        }
      : {
          choose: 'Choose a date',
          today: 'Today',
          clear: 'Clear date',
          time: 'Time (UTC)',
          utc: 'UTC time',
          invalid: 'Select a valid date',
          invalidTime:
            'This clock time does not exist in this time zone. Choose another time.',
        };
}

export type CalendarProps = DayPickerProps & { language?: string };

/** DayPicker's keyboard and locale behavior wrapped in BUI surface and color tokens. */
export function Calendar({
  language = 'en',
  className,
  classNames,
  locale,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      timeZone="UTC"
      showOutsideDays
      captionLayout="dropdown"
      navLayout="after"
      startMonth={new Date('1900-01-01T00:00:00.000Z')}
      endMonth={new Date('2100-12-01T00:00:00.000Z')}
      locale={
        locale ?? (language.startsWith('ko') ? ko : language.startsWith('ja') ? ja : enUS)
      }
      className={cn('w-fit max-w-full text-sm scheme-light dark:scheme-dark', className)}
      classNames={{
        root: 'w-fit',
        months: 'relative flex flex-col gap-4',
        month: 'relative',
        month_caption: 'mb-2 flex h-8 items-center pr-18',
        caption_label: 'flex items-center gap-1 whitespace-nowrap text-xs font-semibold',
        dropdowns: 'flex min-w-0 items-center gap-1.5',
        dropdown_root:
          'relative rounded-md px-1.5 py-1 hover:bg-neutral-soft focus-within:ring-2 focus-within:ring-brand-ring',
        dropdown:
          'absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-default',
        chevron: 'size-3.5 fill-current text-muted-foreground',
        nav: 'absolute top-0 right-0 flex items-center gap-1',
        button_previous:
          'inline-flex size-8 items-center justify-center rounded-md hover:bg-neutral-soft focus-visible:outline-2 focus-visible:outline-brand-border aria-disabled:opacity-40',
        button_next:
          'inline-flex size-8 items-center justify-center rounded-md hover:bg-neutral-soft focus-visible:outline-2 focus-visible:outline-brand-border aria-disabled:opacity-40',
        month_grid: 'w-full border-collapse',
        weekday: 'h-8 w-9 text-center text-xs font-normal text-muted-foreground',
        day: 'size-9 p-0 text-center',
        day_button:
          'inline-flex size-9 items-center justify-center rounded-md font-normal hover:bg-neutral-soft focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-brand-border',
        selected:
          '[&>button]:bg-brand-soft [&>button]:font-semibold [&>button]:text-brand-text',
        today: '[&>button]:ring-1 [&>button]:ring-brand-border [&>button]:ring-inset',
        outside: 'text-muted-foreground/55',
        disabled: 'pointer-events-none opacity-35',
        hidden: 'invisible',
        range_start: '[&>button]:bg-brand-soft [&>button]:text-brand-text',
        range_end: '[&>button]:bg-brand-soft [&>button]:text-brand-text',
        range_middle: 'bg-brand-soft/45',
        footer: 'mt-3 text-xs text-muted-foreground',
        ...classNames,
      }}
      {...props}
    />
  );
}

export type DatePickerProps = Pick<
  AriaAttributes,
  'aria-label' | 'aria-labelledby' | 'aria-describedby' | 'aria-invalid'
> & {
  /** YYYY-MM-DD; an empty string represents no date. */
  value: string;
  onValueChange: (value: string) => void;
  language?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  name?: string;
  className?: string;
  placeholder?: string;
  /** Calendar values remain civil dates; this sets Today and datetime conversion. */
  timeZone?: string;
};

export function DatePicker({
  value,
  onValueChange,
  language = 'en',
  disabled = false,
  required = false,
  id,
  name,
  className,
  placeholder,
  timeZone = 'UTC',
  ...aria
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const popupRef = useRef<HTMLDivElement>(null);
  const valueId = useId();
  if (disabled && open) setOpen(false);
  const selected = parseCalendarDate(value);
  const copy = pickerCopy(language);
  const select = (date: Date | undefined) => {
    if (disabled || (!date && required)) return;
    onValueChange(date ? formatCalendarDate(date) : '');
    setOpen(false);
  };
  const label = selected
    ? new Intl.DateTimeFormat(language, {
        timeZone: 'UTC',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(selected)
    : value
      ? copy.invalid
      : placeholder || copy.choose;
  // Buttons match :read-only too. Enabled triggers use the editable field
  // surface, while disabled triggers retain Input's muted read-only treatment.
  return (
    <div data-slot="date-picker" className={cn('min-w-0', className)}>
      {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
      <span id={valueId} className="sr-only">
        {label}
      </span>
      <Popover open={open && !disabled} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          type="button"
          appearance="outline"
          tone="neutral"
          size="md"
          disabled={disabled}
          {...aria}
          aria-label={aria['aria-label'] ?? copy.choose}
          aria-describedby={[valueId, aria['aria-describedby']].filter(Boolean).join(' ')}
          aria-required={required || undefined}
          className={inputVariants({
            className: cn(
              'justify-between hover:bg-surface-raised active:bg-surface-raised',
              'enabled:read-only:cursor-pointer enabled:read-only:bg-surface-raised',
              'active:translate-y-0 active:scale-100',
              'data-popup-open:border-brand-border data-popup-open:ring-[3px] data-popup-open:ring-brand-ring',
              'aria-invalid:data-popup-open:border-danger-border aria-invalid:data-popup-open:ring-danger-ring',
              !selected && 'text-muted-foreground',
            ),
          })}
        >
          <span className="min-w-0 truncate">{label}</span>
          <CalendarDaysIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
        </PopoverTrigger>
        <PopoverPortal className="z-90">
          <PopoverPositioner align="start" sideOffset={6}>
            <PopoverPopup
              ref={popupRef}
              initialFocus={() =>
                popupRef.current?.querySelector<HTMLButtonElement>(
                  'button[tabindex="0"]',
                ) ?? true
              }
              aria-label={copy.choose}
              className="w-fit max-w-[calc(100vw-2rem)] p-3"
            >
              <Calendar
                today={parseCalendarDate(
                  readDateTimeInZone(new Date().toISOString(), timeZone)!.date,
                )}
                mode="single"
                required={required}
                selected={selected}
                defaultMonth={selected}
                onSelect={select}
                language={language}
              />
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2">
                <Button
                  size="xs"
                  appearance="ghost"
                  tone="neutral"
                  onClick={() =>
                    select(
                      parseCalendarDate(
                        readDateTimeInZone(new Date().toISOString(), timeZone)!.date,
                      ),
                    )
                  }
                >
                  {copy.today}
                </Button>
                {!required && (
                  <Button
                    size="xs"
                    appearance="ghost"
                    tone="neutral"
                    onClick={() => select(undefined)}
                  >
                    {copy.clear}
                  </Button>
                )}
              </div>
            </PopoverPopup>
          </PopoverPositioner>
        </PopoverPortal>
      </Popover>
    </div>
  );
}

export type DateTimePickerProps = Omit<DatePickerProps, 'placeholder'>;

/** Date + clock controls serialize UTC ISO values in the requested display zone.
 * The default is UTC. */
export function DateTimePicker({
  value,
  onValueChange,
  language = 'en',
  disabled = false,
  required = false,
  id,
  name,
  className,
  timeZone = 'UTC',
  ...aria
}: DateTimePickerProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const parts = readDateTimeInZone(value, timeZone);
  const [draft, setDraft] = useState(() => ({
    source: value,
    zone: timeZone,
    date: parts?.date ?? '',
    time: parts?.time ?? '00:00:00',
    milliseconds: parts?.milliseconds ?? 0,
  }));
  const current =
    draft.source === value && draft.zone === timeZone
      ? draft
      : {
          source: value,
          zone: timeZone,
          date: parts?.date ?? '',
          time: parts?.time ?? '00:00:00',
          milliseconds: parts?.milliseconds ?? 0,
        };
  const copy = pickerCopy(language);
  const update = (date: string, time: string) => {
    const next = combineDateTimeInZone(date, time, current.milliseconds, timeZone, value);
    setDraft({
      source: next,
      zone: timeZone,
      date,
      time,
      milliseconds: current.milliseconds,
    });
    onValueChange(next);
  };
  const invalidClock = Boolean(
    current.date &&
    current.time &&
    !combineDateTimeInZone(
      current.date,
      current.time,
      current.milliseconds,
      timeZone,
      value,
    ),
  );
  return (
    <div
      data-slot="date-time-picker"
      className={cn('@container/date-time-picker min-w-0 space-y-1.5', className)}
    >
      {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
      <div className="grid min-w-0 grid-cols-1 gap-2 @min-[22rem]/date-time-picker:grid-cols-[minmax(0,1fr)_8.5rem]">
        <DatePicker
          id={controlId}
          value={current.date}
          onValueChange={(date) => update(date, current.time)}
          language={language}
          timeZone={timeZone}
          required={required}
          disabled={disabled}
          {...aria}
        />
        <Input
          id={`${controlId}-time`}
          type="time"
          step="1"
          value={current.time}
          onChange={(event) => update(current.date, event.target.value)}
          required={required}
          disabled={disabled}
          aria-label={`${aria['aria-label'] ?? copy.choose} · ${timeZone === 'UTC' ? copy.time : timeZone}`}
          aria-invalid={aria['aria-invalid'] || invalidClock || undefined}
          aria-describedby={aria['aria-describedby']}
          className="min-w-0 tabular-nums scheme-light dark:scheme-dark"
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {timeZone === 'UTC' ? copy.utc : timeZone}
      </p>
      {invalidClock && (
        <p role="alert" className="text-xs text-danger-text">
          {copy.invalidTime}
        </p>
      )}
    </div>
  );
}
