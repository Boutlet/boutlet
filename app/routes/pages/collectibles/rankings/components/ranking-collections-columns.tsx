import type { ColumnDef } from '@tanstack/react-table';
import { TriangleIcon } from 'lucide-react';
import { useMemo } from 'react';

import { Timeframe } from '~/common/constants';
import { Avatar } from '~/components/ui/avatar';
import useQueries from '~/hooks/use-queries';
import { cn, toComma } from '~/lib/utils';

import type { ClientCollection } from '../../types/collections';

export const useRankingCollectionsColumns = (): ColumnDef<ClientCollection>[] => {
  const [queries] = useQueries<{ timeframe?: Timeframe }>();
  const timeframe = queries.timeframe;

  return useMemo(
    () => [
      {
        accessorKey: 'rank',
        header: () => <span>순위</span>,
        cell: ({ row }) => (
          <div className="font-semibold text-nowrap">{row.index + 1}</div>
        ),
        meta: {
          className: 'w-[10px] text-center',
        },
      },
      {
        accessorKey: 'name',
        header: () => <span className="">이름</span>,
        cell: ({ row }) => {
          return (
            <div className="flex items-center gap-2">
              <Avatar
                src={row.original.avatar}
                alt={row.getValue('name')}
                fallback={(row.getValue('name') as string).substring(0, 2).toUpperCase()}
                className="size-20 rounded-md"
              />
              <p className="truncate">{row.getValue('name')}</p>
            </div>
          );
        },
        meta: {
          className: 'max-w-20',
        },
      },
      {
        accessorKey: 'stats',
        id: 'volume',
        header: () => <span className="flex justify-end">볼륨</span>,
        cell: ({ row }) => {
          const stats = row.getValue('stats')?.[0];

          const volume24h = stats.volume24hUsd;
          const volume7d = stats.volume7dUsd;
          const volume30d = stats.volume30dUsd;
          const percent24h = stats.volume24hChangePercent;
          const percent7d = stats.volume7dChangePercent;
          const percent30d = stats.volume30dChangePercent;

          const volume =
            timeframe === Timeframe.ONE_DAY
              ? volume24h
              : timeframe === Timeframe.SEVEN_DAYS
                ? volume7d
                : volume30d;
          const percent =
            timeframe === Timeframe.ONE_DAY
              ? percent24h
              : timeframe === Timeframe.SEVEN_DAYS
                ? percent7d
                : percent30d;

          return (
            <div className="flex flex-col items-end">
              <span className="max-w-full truncate">
                $ <span className="text-[17px] font-semibold">{toComma(volume, 2)}</span>
              </span>
              {percent !== 0 && (
                <span
                  className={cn(
                    'flex items-center gap-1 text-xs',
                    percent > 0 && 'text-green-500',
                    percent < 0 && 'text-red-500',
                  )}
                >
                  <TriangleIcon
                    fill="currentColor"
                    className={cn('h-2 w-2', percent > 0 ? '' : 'rotate-180')}
                  />
                  {percent.toFixed(2)}%
                </span>
              )}
            </div>
          );
        },
        meta: {
          className: 'w-[150px]',
        },
      },
      {
        accessorKey: 'stats',
        id: 'floorPrice',
        header: () => <span className="flex justify-end">최저 판매가</span>,
        cell: ({ row }) => {
          const stats = row.getValue('stats')?.[0];

          const floorPrice = stats.floorPriceUsd;
          const percent24h = stats.floorPrice24hChangePercent;
          const percent7d = stats.floorPrice7dChangePercent;
          const percent30d = stats.floorPrice30dChangePercent;

          const percent =
            timeframe === Timeframe.ONE_DAY
              ? percent24h
              : timeframe === Timeframe.SEVEN_DAYS
                ? percent7d
                : percent30d;

          return (
            <div className="flex flex-col items-end">
              <span className="max-w-full truncate">
                ${' '}
                <span className="text-[17px] font-semibold">
                  {toComma(floorPrice, 2)}
                </span>
              </span>
              {percent !== 0 && (
                <span
                  className={cn(
                    'flex items-center gap-1 text-xs',
                    percent > 0 && 'text-green-500',
                    percent < 0 && 'text-red-500',
                  )}
                >
                  <TriangleIcon
                    fill="currentColor"
                    className={cn('h-2 w-2', percent > 0 ? '' : 'rotate-180')}
                  />
                  {percent.toFixed(2)}%
                </span>
              )}
            </div>
          );
        },
        meta: {
          className: 'w-[150px]',
        },
      },
      {
        accessorKey: 'stats',
        header: () => <span className="flex justify-end">판매</span>,
        cell: ({ row }) => {
          const stats = row.getValue('stats')?.[0];

          const sales24h = stats.sales24h;
          const sales7d = stats.sales7d;
          const sales30d = stats.sales30d;
          const percent24h = stats.sales24hChangePercent;
          const percent7d = stats.sales7dChangePercent;
          const percent30d = stats.sales30dChangePercent;

          const sales =
            timeframe === Timeframe.ONE_DAY
              ? sales24h
              : timeframe === Timeframe.SEVEN_DAYS
                ? sales7d
                : sales30d;
          const percent =
            timeframe === Timeframe.ONE_DAY
              ? percent24h
              : timeframe === Timeframe.SEVEN_DAYS
                ? percent7d
                : percent30d;

          return (
            <div className="flex flex-col items-end">
              <span className="max-w-full truncate text-[17px] font-semibold">
                {sales}
              </span>
              {percent !== 0 && (
                <span
                  className={cn(
                    'flex items-center gap-1 text-xs',
                    percent > 0 && 'text-green-500',
                    percent < 0 && 'text-red-500',
                  )}
                >
                  <TriangleIcon
                    fill="currentColor"
                    className={cn('h-2 w-2', percent > 0 ? '' : 'rotate-180')}
                  />
                  {percent.toFixed(2)}%
                </span>
              )}
            </div>
          );
        },
        meta: {
          className: 'w-[150px] pr-5 ',
        },
      },
    ],
    [timeframe],
  );
};
