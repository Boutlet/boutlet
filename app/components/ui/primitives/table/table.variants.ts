import { tv } from 'tailwind-variants';

export const tableVariants = tv({
  slots: {
    container:
      'relative w-full min-w-0 overflow-x-auto rounded-[0.875rem] border border-border bg-surface',
    table: 'w-full caption-bottom border-collapse text-sm text-foreground',
    header: 'border-b border-border bg-muted/45',
    body: '[&_tr:last-child]:border-0',
    footer: 'border-t border-border bg-muted/45 font-medium',
    row: 'border-b border-border transition-colors hover:bg-neutral-soft/35 data-[selected]:bg-brand-soft/45 motion-reduce:transition-none',
    head: 'h-11 px-4 text-left align-middle text-xs font-semibold whitespace-nowrap text-muted-foreground [&:has([data-table-sort-button])]:pl-2',
    cell: 'px-4 py-3 text-left align-middle',
    caption: 'px-4 py-3 text-left text-xs text-muted-foreground',
    pagination:
      'flex min-w-0 flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground',
  },
});
