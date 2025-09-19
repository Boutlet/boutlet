import { type Table } from '@tanstack/react-table';

import { Skeleton } from '~/components/ui/skeleton';
import { TableCell, TableRow } from '~/components/ui/table';

import type { ClientCollection } from '../../types/collections';

export default function RankingCollectionsTableSkeleton({
  table,
}: {
  table: Table<ClientCollection>;
}) {
  return Array.from({ length: 30 }).map((_, index) => (
    <TableRow key={index} className="h-[100px]">
      {table.getAllColumns().map((column) => (
        <TableCell
          key={`skeleton-${column.id}-${index}`}
          className={column.columnDef.meta?.className ?? ''}
        >
          {column.id === 'rank' ? (
            <Skeleton className="h-3 w-full rounded-md" />
          ) : column.id === 'name' ? (
            <div className="flex items-center gap-2">
              <Skeleton className="aspect-square size-20 rounded-md" />
              <Skeleton className="h-4 w-1/2 rounded-md" />
            </div>
          ) : (
            <div className="flex flex-col items-center space-y-2">
              <Skeleton className="mx-auto h-4 w-full rounded-md" />
              <Skeleton className="mx-auto h-4 w-1/2 rounded-md" />
            </div>
          )}
        </TableCell>
      ))}
    </TableRow>
  ));
}
