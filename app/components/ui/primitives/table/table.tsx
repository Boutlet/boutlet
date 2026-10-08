import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from 'lucide-react';
import type * as React from 'react';

import { Button, type ButtonProps } from '~/components/ui/primitives/button';
import {
  Select,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectLabel,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/primitives/select';

import { tableVariants } from './table.variants';
import { getTablePageItems, getTablePaginationState } from './table-pagination';

const styles = tableVariants();

export type TableContainerProps = React.ComponentProps<'div'>;
export type TableProps = React.ComponentProps<'table'>;
export type TableHeaderProps = React.ComponentProps<'thead'>;
export type TableBodyProps = React.ComponentProps<'tbody'>;
export type TableFooterProps = React.ComponentProps<'tfoot'>;
export type TableRowProps = React.ComponentProps<'tr'>;
export type TableHeadProps = React.ComponentProps<'th'>;
export type TableCellProps = React.ComponentProps<'td'>;
export type TableCaptionProps = React.ComponentProps<'caption'>;

export function TableContainer({ className, ...props }: TableContainerProps) {
  return (
    <div
      {...props}
      data-slot="table-container"
      className={styles.container({ className })}
    />
  );
}

export function Table({ className, ...props }: TableProps) {
  return <table {...props} data-slot="table" className={styles.table({ className })} />;
}

export function TableHeader({ className, ...props }: TableHeaderProps) {
  return (
    <thead {...props} data-slot="table-header" className={styles.header({ className })} />
  );
}

export function TableBody({ className, ...props }: TableBodyProps) {
  return (
    <tbody {...props} data-slot="table-body" className={styles.body({ className })} />
  );
}

export function TableFooter({ className, ...props }: TableFooterProps) {
  return (
    <tfoot {...props} data-slot="table-footer" className={styles.footer({ className })} />
  );
}

export function TableRow({ className, ...props }: TableRowProps) {
  return <tr {...props} data-slot="table-row" className={styles.row({ className })} />;
}

/** Apply aria-sort here when this header contains a controlled TableSortButton. */
export function TableHead({ className, scope = 'col', ...props }: TableHeadProps) {
  return (
    <th
      {...props}
      scope={scope}
      data-slot="table-head"
      className={styles.head({ className })}
    />
  );
}

export function TableCell({ className, ...props }: TableCellProps) {
  return <td {...props} data-slot="table-cell" className={styles.cell({ className })} />;
}

export function TableCaption({ className, ...props }: TableCaptionProps) {
  return (
    <caption
      {...props}
      data-slot="table-caption"
      className={styles.caption({ className })}
    />
  );
}

export type TableSortDirection = 'asc' | 'desc' | false;
export type TableSortLabels = { asc: string; desc: string; none: string };
export type TableSortButtonProps = ButtonProps & {
  direction: TableSortDirection;
  /** Current sort state, read after the visible column label. */
  labels?: Partial<TableSortLabels>;
};

const defaultSortLabels: TableSortLabels = {
  asc: 'Sorted ascending',
  desc: 'Sorted descending',
  none: 'Not sorted',
};

export function TableSortButton({
  direction,
  labels,
  children,
  appearance = 'ghost',
  tone = 'neutral',
  size = 'xs',
  ...props
}: TableSortButtonProps) {
  const Icon =
    direction === 'asc'
      ? ArrowUpIcon
      : direction === 'desc'
        ? ArrowDownIcon
        : ArrowUpDownIcon;
  const stateLabel = { ...defaultSortLabels, ...labels }[direction || 'none'];

  return (
    <Button
      {...props}
      type="button"
      appearance={appearance}
      tone={tone}
      size={size}
      data-table-sort-button=""
      data-direction={direction || 'none'}
    >
      {children}
      <Icon aria-hidden="true" />
      <span className="sr-only"> {stateLabel}</span>
    </Button>
  );
}

export type TablePaginationSummary = {
  page: number;
  totalPages: number;
  totalItems: number;
  rangeStart: number;
  rangeEnd: number;
};

export type TablePaginationLabels = {
  nav: string;
  first: string;
  previous: string;
  next: string;
  last: string;
  pageSize: string;
  page: (page: number) => string;
  summary: (state: TablePaginationSummary) => string;
};

export type TablePaginationProps = {
  /** One-based page. An out-of-range value is bounded for display and navigation. */
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  /** The caller updates pageSize and resets page together when required. */
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: readonly number[];
  disabled?: boolean;
  labels?: Partial<TablePaginationLabels>;
  className?: string;
};

const defaultPaginationLabels: TablePaginationLabels = {
  nav: 'Table pagination',
  first: 'First page',
  previous: 'Previous page',
  next: 'Next page',
  last: 'Last page',
  pageSize: 'Rows per page',
  page: (page) => `Page ${page}`,
  summary: ({ page, totalPages, totalItems, rangeStart, rangeEnd }) =>
    `${rangeStart}–${rangeEnd} of ${totalItems} items · Page ${page} of ${totalPages}`,
};

export function TablePagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  disabled = false,
  labels,
  className,
}: TablePaginationProps) {
  const state = getTablePaginationState({ page, pageSize, totalItems });
  const text = { ...defaultPaginationLabels, ...labels };
  const pageItems = getTablePageItems(state.totalPages, state.page);
  const sizes = [...new Set([...pageSizeOptions, state.pageSize])]
    .filter((size) => Number.isSafeInteger(size) && size > 0)
    .sort((a, b) => a - b)
    .map((value) => ({ value, label: String(value) }));

  const changePage = (nextPage: number) => {
    if (
      disabled ||
      nextPage === state.page ||
      nextPage < 1 ||
      nextPage > state.totalPages
    )
      return;
    onPageChange(nextPage);
  };

  return (
    <nav
      aria-label={text.nav}
      data-slot="table-pagination"
      className={styles.pagination({ className })}
    >
      <p
        aria-live="polite"
        aria-atomic="true"
        data-slot="table-pagination-summary"
        className="m-0"
      >
        {text.summary(state)}
      </p>
      <div className="flex max-w-full min-w-0 flex-wrap items-center gap-x-4 gap-y-3">
        {onPageSizeChange && (
          <Select<number>
            items={sizes}
            value={state.pageSize}
            disabled={disabled}
            onValueChange={(value) => {
              if (!disabled && value !== null && value !== state.pageSize)
                onPageSizeChange(value);
            }}
          >
            <div className="flex items-center gap-2">
              <SelectLabel className="mb-0 font-medium text-muted-foreground">
                {text.pageSize}
              </SelectLabel>
              <SelectTrigger size="sm" aria-label={text.pageSize} className="min-w-18">
                <SelectValue />
              </SelectTrigger>
            </div>
            <SelectPortal>
              <SelectPositioner alignItemWithTrigger={false} sideOffset={6}>
                <SelectPopup>
                  <SelectList>
                    {sizes.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        <SelectItemText>{option.label}</SelectItemText>
                        <SelectItemIndicator />
                      </SelectItem>
                    ))}
                  </SelectList>
                </SelectPopup>
              </SelectPositioner>
            </SelectPortal>
          </Select>
        )}
        <div className="flex max-w-full items-center gap-1 overflow-x-auto">
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="xs"
            iconOnly
            aria-label={text.first}
            disabled={disabled || state.page === 1}
            className="hidden t:inline-flex"
            data-table-page-control="first"
            onClick={() => changePage(1)}
          >
            <ChevronsLeftIcon aria-hidden="true" />
          </Button>
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="xs"
            iconOnly
            aria-label={text.previous}
            disabled={disabled || state.page === 1}
            data-table-page-control="previous"
            onClick={() => changePage(state.page - 1)}
          >
            <ChevronLeftIcon aria-hidden="true" />
          </Button>
          {pageItems.map((item) =>
            typeof item === 'number' ? (
              <Button
                key={item}
                type="button"
                appearance={item === state.page ? 'soft' : 'ghost'}
                tone={item === state.page ? 'brand' : 'neutral'}
                size="xs"
                iconOnly
                aria-label={text.page(item)}
                aria-current={item === state.page ? 'page' : undefined}
                disabled={disabled}
                data-table-page={item}
                onClick={() => changePage(item)}
              >
                {item}
              </Button>
            ) : (
              <span
                key={item}
                aria-hidden="true"
                className="flex size-7 shrink-0 items-center justify-center"
              >
                …
              </span>
            ),
          )}
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="xs"
            iconOnly
            aria-label={text.next}
            disabled={disabled || state.page === state.totalPages}
            data-table-page-control="next"
            onClick={() => changePage(state.page + 1)}
          >
            <ChevronRightIcon aria-hidden="true" />
          </Button>
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="xs"
            iconOnly
            aria-label={text.last}
            disabled={disabled || state.page === state.totalPages}
            className="hidden t:inline-flex"
            data-table-page-control="last"
            onClick={() => changePage(state.totalPages)}
          >
            <ChevronsRightIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
    </nav>
  );
}
