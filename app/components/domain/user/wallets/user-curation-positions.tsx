import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';

import { curationCopy } from '~/components/domain/post/curation/curation-copy';
import { Button } from '~/components/ui/primitives/button';
import { myCurationPositions } from '~/lib/api/curation/curation.api';
import { useUiLanguage } from '~/lib/i18n';
import { serviceCopy } from '~/lib/paid-services/copy';

export function UserCurationPositions({ viewerId }: { viewerId: string }) {
  const [open, setOpen] = useState(false);
  const language = useUiLanguage();
  const copy = serviceCopy(language);
  const curation = curationCopy(language);
  const list = useInfiniteQuery({
    queryKey: ['wallet-curation-positions', viewerId],
    enabled: open,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const result = await myCurationPositions(pageParam, signal);
      if (result.ok === false) throw new Error(curation.unavailable);
      return result.data;
    },
    getNextPageParam: (page) => page.cursor ?? undefined,
  });
  const positions = list.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <details
      className="rounded-xl border border-border-subtle p-4"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer font-medium">{copy.myStakes}</summary>
      {open && (
        <div className="mt-4 grid gap-3 text-sm">
          {list.isPending && <p role="status">{curation.loading}</p>}
          {list.isError && <p role="alert">{curation.unavailable}</p>}
          {list.isSuccess && !positions.length && <p>{copy.emptyStakes}</p>}
          {positions.map(({ id, pool, curatorAddress }) => {
            const targetId = pool?.serviceId ?? pool?.postId;
            if (!targetId) return null;
            const route = pool.serviceId ? 'services' : 'posts';
            const type = pool.serviceId ? copy.service : copy.stakePost;
            return (
              <Link
                key={id}
                className="min-w-0 rounded-lg border border-border-subtle px-3 py-2 hover:underline"
                to={`/${route}/${encodeURIComponent(targetId)}/curation?wallet=${encodeURIComponent(curatorAddress)}`}
              >
                <span className="block truncate">
                  {type} · {targetId}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {curatorAddress}
                </span>
              </Link>
            );
          })}
          {list.hasNextPage && (
            <Button
              appearance="outline"
              size="sm"
              disabled={list.isFetching}
              onClick={() => void list.fetchNextPage()}
            >
              {copy.moreStakes}
            </Button>
          )}
          {list.isError && !list.hasNextPage && (
            <Button appearance="outline" size="sm" onClick={() => void list.refetch()}>
              {curation.refresh}
            </Button>
          )}
        </div>
      )}
    </details>
  );
}
