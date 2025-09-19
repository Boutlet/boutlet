import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  type RowData,
  useReactTable,
} from '@tanstack/react-table';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { cn } from '~/lib/utils';
import { useCollectionRankingStore } from '~/stores/use-collection-ranking-store';

import type { ClientCollection } from '../../types/collections';
import AnimatedRounded from './animated-rounded';
import RankingCollectionsTableSkeleton from './ranking-collections-table-skeleton';

declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    className: string;
  }
}

interface RankingCollectionsTableProps {
  columns: ColumnDef<ClientCollection>[];
  data: ClientCollection[];
  isLoading: boolean;
  isInitialized: boolean;
}

export const RankingCollectionsTable = ({
  columns,
  data,
  isLoading,
  isInitialized,
}: RankingCollectionsTableProps) => {
  const { rowSelection, setRowSelection } = useCollectionRankingStore();
  const selectRowIndex = Number(Object.keys(rowSelection)[0]);

  const table = useReactTable({
    data,
    columns,
    state: {
      rowSelection,
    },
    enableRowSelection: true,
    enableMultiRowSelection: false,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <Table containerClassName="overflow-x-visible">
      <TableHeader className="sticky top-0 z-30 bg-background">
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id} className="group/row">
            {headerGroup.headers.map((header) => {
              return (
                <TableHead
                  key={header.id}
                  colSpan={header.colSpan}
                  className={cn(header.column.columnDef.meta?.className ?? '')}
                >
                  {flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              );
            })}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody className="">
        {table.getRowModel().rows?.length > 0 &&
          table.getRowModel().rows.map((row) => (
            <TableRow
              key={row.id}
              data-state={selectRowIndex === row.index && 'selected'}
              className={cn(
                'group/row relative h-[100px] cursor-pointer hover:bg-foreground/10',
              )}
              onClick={() => {
                if (selectRowIndex !== row.index) {
                  row.toggleSelected();
                }
              }}
            >
              {row.getVisibleCells().map((cell, cellIndex, cells) => {
                const isLastCell = cells.length - 1 === cellIndex;
                return (
                  <TableCell
                    key={cell.id}
                    className={cell.column.columnDef.meta?.className ?? ''}
                  >
                    {selectRowIndex === row.index && isLastCell && (
                      <>
                        {selectRowIndex !== 0 && (
                          <AnimatedRounded direction="top" className="rotate-270" />
                        )}
                        {selectRowIndex !== data.length - 1 && (
                          <AnimatedRounded direction="bottom" className="rotate-180" />
                        )}
                      </>
                    )}
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        {(!isInitialized || isLoading) && (
          <RankingCollectionsTableSkeleton table={table} />
        )}
      </TableBody>
    </Table>
  );
};
