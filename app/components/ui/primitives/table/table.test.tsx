import assert from 'node:assert/strict';
import { it } from 'node:test';

import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { Select } from '~/components/ui/primitives/select';

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TableHeader,
  TablePagination,
  type TablePaginationProps,
  TableRow,
  TableSortButton,
} from './table';
import { getTablePageItems, getTablePaginationState } from './table-pagination';

function pagination(props: Partial<TablePaginationProps> = {}) {
  return renderToStaticMarkup(
    <TablePagination
      page={1}
      pageSize={10}
      totalItems={100}
      onPageChange={() => {}}
      {...props}
    />,
  );
}

function controlTag(html: string, control: string) {
  const tag = html.match(
    new RegExp(`<button[^>]*data-table-page-control="${control}"[^>]*>`),
  )?.[0];
  assert.ok(tag, `Missing ${control} control`);
  return tag;
}

it('preserves native table semantics, scoped headers, captions, footer and horizontal overflow', () => {
  const html = renderToStaticMarkup(
    <TableContainer className="rounded-none">
      <Table aria-label="Members">
        <TableCaption>Current members</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead aria-sort="ascending">Name</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow data-selected="">
            <TableHead scope="row">Ada</TableHead>
            <TableCell>Active</TableCell>
          </TableRow>
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={2}>One member</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </TableContainer>,
  );
  assert.match(html, /data-slot="table-container"[^>]*overflow-x-auto/);
  assert.match(html, /<table aria-label="Members"/);
  assert.match(html, /<caption[^>]*>Current members<\/caption>/);
  assert.match(html, /<thead/);
  assert.match(html, /<tbody/);
  assert.match(html, /<tfoot/);
  assert.match(html, /<th aria-sort="ascending" scope="col"/);
  assert.match(html, /<th scope="row"/);
  assert.match(html, /<td colSpan="2"/);
  assert.match(html, /rounded-none/);
  assert.doesNotMatch(
    html.match(/data-slot="table-container"[^>]*>/)?.[0] ?? '',
    /rounded-\[0\.875rem\]/,
  );
});

it('renders a text sorting button with decorative icon and localized controlled state', () => {
  for (const [direction, label] of [
    ['asc', 'Ascending'],
    ['desc', 'Descending'],
    [false, 'Unsorted'],
  ] as const) {
    const html = renderToStaticMarkup(
      <TableSortButton
        direction={direction}
        labels={{ asc: 'Ascending', desc: 'Descending', none: 'Unsorted' }}
      >
        Name
      </TableSortButton>,
    );
    assert.match(html, /type="button"/);
    assert.match(html, /Name<svg[^>]*aria-hidden="true"/);
    assert.match(html, new RegExp(`class="sr-only"> ${label}`));
    assert.match(html, new RegExp(`data-direction="${direction || 'none'}"`));
    assert.doesNotMatch(html, /aria-sort=| direction=/);
  }
});

it('disables only unavailable boundary directions and exposes one current page before hydration', () => {
  const first = pagination();
  for (const control of ['first', 'previous'])
    assert.match(controlTag(first, control), / disabled=""/);
  for (const control of ['next', 'last'])
    assert.doesNotMatch(controlTag(first, control), / disabled=""/);
  const last = pagination({ page: 10 });
  for (const control of ['next', 'last'])
    assert.match(controlTag(last, control), / disabled=""/);
  for (const control of ['first', 'previous'])
    assert.doesNotMatch(controlTag(last, control), / disabled=""/);
  assert.equal((last.match(/aria-current="page"/g) ?? []).length, 1);
  assert.match(last, /aria-label="Page 10" aria-current="page"/);
  assert.match(last, /91–100 of 100 items · Page 10 of 10/);
});

it('renders an empty range and bounds stale page values when the result count shrinks', () => {
  const empty = pagination({ page: 12, totalItems: 0 });
  assert.match(empty, /0–0 of 0 items · Page 1 of 1/);
  for (const control of ['first', 'previous', 'next', 'last'])
    assert.match(controlTag(empty, control), / disabled=""/);
  const shrunk = pagination({ page: 20, totalItems: 21 });
  assert.match(shrunk, /21–21 of 21 items · Page 3 of 3/);
  assert.match(shrunk, /aria-label="Page 3" aria-current="page"/);
  assert.deepEqual(getTablePaginationState({ page: -5, pageSize: 0, totalItems: -1 }), {
    page: 1,
    pageSize: 1,
    totalPages: 1,
    totalItems: 0,
    rangeStart: 0,
    rangeEnd: 0,
  });
  assert.deepEqual(
    getTablePaginationState({ page: NaN, pageSize: Infinity, totalItems: NaN }),
    { page: 1, pageSize: 1, totalPages: 1, totalItems: 0, rangeStart: 0, rangeEnd: 0 },
  );
});

it('keeps page windows bounded with current, first, last and ellipses across a large collection', () => {
  for (const page of [1, 4, 5, 500, 997, 1000]) {
    const items = getTablePageItems(1000, page);
    assert.equal(items.length, 7);
    assert.equal(items[0], 1);
    assert.equal(items.at(-1), 1000);
    assert.ok(items.includes(page));
    const pages = items.filter((item): item is number => typeof item === 'number');
    assert.deepEqual(
      pages,
      [...new Set(pages)].sort((a, b) => a - b),
    );
    assert.ok(items.some((item) => typeof item === 'string'));
  }
  assert.deepEqual(getTablePageItems(3, 2), [1, 2, 3]);
  assert.deepEqual(getTablePageItems(0, 0), [1]);
  const html = pagination({ page: 50, totalItems: 1000 });
  assert.equal((html.match(/data-table-page="/g) ?? []).length, 5);
  assert.match(html, /aria-hidden="true"[^>]*>…/);
});

it('supports all localized accessible labels and a labeled Base UI page-size select', () => {
  const html = pagination({
    page: 2,
    onPageSizeChange: () => {},
    pageSizeOptions: [10, 25],
    labels: {
      nav: '회원 페이지',
      first: '처음',
      previous: '이전',
      next: '다음',
      last: '마지막',
      pageSize: '페이지 크기',
      page: (page) => `${page}쪽`,
      summary: ({ rangeStart, rangeEnd, totalItems }) =>
        `${totalItems}명 중 ${rangeStart}–${rangeEnd}명`,
    },
  });
  assert.match(html, /<nav aria-label="회원 페이지"/);
  for (const label of ['처음', '이전', '다음', '마지막', '2쪽'])
    assert.match(html, new RegExp(`aria-label="${label}"`));
  assert.match(html, /100명 중 11–20명/);
  assert.match(html, /data-slot="select-label"[^>]*>페이지 크기/);
  const selectTrigger =
    html.match(/<button[^>]*data-slot="select-trigger"[^>]*>/)?.[0] ?? '';
  assert.match(selectTrigger, /aria-label="페이지 크기"/);
  assert.match(html, /aria-live="polite" aria-atomic="true"/);
  assert.doesNotMatch(pagination(), /data-slot="select-trigger"/);
});

type InspectableProps = {
  children?: ReactNode;
  onClick?: () => void;
  'data-table-page-control'?: string;
};
function findControl(
  node: ReactNode,
  control: string,
): ReactElement<InspectableProps> | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<InspectableProps>(child)) continue;
    if (child.props['data-table-page-control'] === control) return child;
    const found = findControl(child.props.children, control);
    if (found) return found;
  }
}

it('requests only valid page changes without mutating controlled props or firing disabled controls', () => {
  const changes: number[] = [];
  const props = {
    page: 2,
    pageSize: 10,
    totalItems: 25,
    onPageChange: (page: number) => changes.push(page),
  };
  const tree = TablePagination(props);
  for (const control of ['first', 'previous', 'next', 'last'])
    findControl(tree, control)?.props.onClick?.();
  assert.deepEqual(changes, [1, 1, 3, 3]);
  assert.equal(props.page, 2);
  const disabled = TablePagination({ ...props, disabled: true });
  findControl(disabled, 'next')?.props.onClick?.();
  const empty = TablePagination({ ...props, totalItems: 0 });
  findControl(empty, 'previous')?.props.onClick?.();
  findControl(empty, 'next')?.props.onClick?.();
  assert.deepEqual(changes, [1, 1, 3, 3]);
  const html = pagination({ disabled: true, onPageSizeChange: () => {} });
  for (const tag of html.match(/<button[^>]*>/g) ?? []) assert.match(tag, / disabled=""/);
});

type SelectInspectionProps = {
  children?: ReactNode;
  items?: { value: number; label: string }[];
  value?: number;
  onValueChange?: (value: number | null) => void;
};

function findSizeSelect(
  node: ReactNode,
): ReactElement<SelectInspectionProps> | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<SelectInspectionProps>(child)) continue;
    if (child.type === Select) return child;
    const found = findSizeSelect(child.props.children);
    if (found) return found;
  }
}

it('keeps page-size selection controlled, deduplicates valid options and leaves page reset to the caller', () => {
  const sizes: number[] = [];
  const pages: number[] = [];
  const props = {
    page: 2,
    pageSize: 20,
    totalItems: 100,
    onPageChange: (page: number) => pages.push(page),
    onPageSizeChange: (size: number) => sizes.push(size),
    pageSizeOptions: [10, 10, 50, -1, 0, 1.5, NaN],
  };
  const select = findSizeSelect(TablePagination(props));
  assert.ok(select);
  assert.equal(select.props.value, 20);
  assert.deepEqual(select.props.items, [
    { value: 10, label: '10' },
    { value: 20, label: '20' },
    { value: 50, label: '50' },
  ]);
  for (const size of [20, null, 50]) select.props.onValueChange?.(size);
  assert.deepEqual(sizes, [50]);
  assert.deepEqual(pages, []);
  assert.equal(props.pageSize, 20);
  findSizeSelect(TablePagination({ ...props, disabled: true }))?.props.onValueChange?.(
    10,
  );
  assert.deepEqual(sizes, [50]);
});
