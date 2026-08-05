import { useCallback, useEffect, useState } from 'react';
import {
  type ClientLoaderFunctionArgs,
  Link,
  type LoaderFunctionArgs,
  type MetaFunction,
  useLoaderData,
} from 'react-router';

import { userCurationsPageLoader } from '~/.server/controllers/users/user-curations.controller';
import { userCurationsClientLoader } from '~/client/user-curations.client';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Skeleton } from '~/components/ui/skeleton';
import useObserver from '~/hooks/use-observer';
import type { UserCurationListResult } from '~/lib/api/curation/types/curation.types';
import { hydrateData } from '~/lib/hydrate';
import { mergeMeta } from '~/lib/meta';
import {
  userCurationPositionsList,
  userCurationTransactionsList,
} from '~/routes/apis/curation/user-curations';

import UserCurationPositionItem from './components/user-curation-position-item';
import UserCurationTab from './components/user-curation-tab';
import UserCurationTransactionItem from './components/user-curation-transaction-item';

const PAGE_SIZE = 40;

export const loader = async (args: LoaderFunctionArgs) => {
  return userCurationsPageLoader(args);
};

export const clientLoader = async (args: ClientLoaderFunctionArgs) => {
  return hydrateData<typeof loader, typeof userCurationsClientLoader>(
    args,
    userCurationsClientLoader,
  );
};
clientLoader.hydrate = true as const;

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  const mergedMeta = mergeMeta({ t: loaderData.t, matches });
  const withoutTitle = mergedMeta.filter((data) => !('title' in data));
  const withoutDescription = withoutTitle.filter(
    (data) => !('name' in data && data.name === 'description'),
  );
  return [
    ...withoutDescription,
    {
      title: loaderData.user?.displayName
        ? `${loaderData.user.displayName} | ${loaderData.t.meta.title}`
        : loaderData.t.meta.title,
    },
    {
      name: 'description',
      content: loaderData.user?.bio || loaderData.t.meta.description,
    },
  ];
};

export default function UserCurationsPage() {
  const {
    t,
    user,
    tab,
    curations: initialCurations,
  } = useLoaderData<typeof clientLoader>();
  const [curations, setCurations] = useState<UserCurationListResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadErrorTab, setLoadErrorTab] = useState<UserCurationListResult['tab'] | null>(
    null,
  );

  useEffect(() => {
    if (!initialCurations) return;

    let active = true;

    Promise.resolve(initialCurations)
      .then((data) => {
        if (!active) return;
        setCurations(data);
        setLoadErrorTab(null);
      })
      .catch((error) => {
        if (!active) return;
        setLoadErrorTab(tab);
        console.error(error);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialCurations, tab]);

  const moreCurations = useCallback(() => {
    if (!curations?.cursor || isLoadingMore) return;

    const currentTab = curations.tab;
    const request =
      currentTab === 'positions'
        ? userCurationPositionsList({
            cursor: curations.cursor,
            limit: PAGE_SIZE,
          })
        : userCurationTransactionsList({
            cursor: curations.cursor,
            limit: PAGE_SIZE,
          });

    setIsLoadingMore(true);
    setLoadErrorTab(null);
    request
      .then((response) => {
        if (response.ok === false) {
          setLoadErrorTab(currentTab);
          console.error(
            response.data?.error?.message || 'User curation list fetch failed',
          );
          return;
        }
        setCurations((previous) => {
          if (!previous || previous.tab !== currentTab) return previous;
          return {
            tab: previous.tab,
            cursor: response.data.cursor,
            items: [...previous.items, ...response.data.items],
          } as UserCurationListResult;
        });
      })
      .catch((error) => {
        setLoadErrorTab(currentTab);
        console.error(error);
      })
      .finally(() => setIsLoadingMore(false));
  }, [curations, isLoadingMore]);

  const { observerTarget } = useObserver(curations?.items ?? [], moreCurations, {
    threshold: 1,
    rootMargin: '120px',
  });
  const avatarRenderCache = user.currentAvatar?.renderCache;
  const activeTab = tab || 'positions';
  const hasLoadError = loadErrorTab === activeTab;
  const isCurrentTabLoading =
    !hasLoadError && (isLoading || curations?.tab !== activeTab);
  const isEmpty = !isCurrentTabLoading && !hasLoadError && curations?.items.length === 0;

  return (
    <div className="flex h-full w-full justify-center pt-10 d:pt-0">
      <div className="@container relative bottom-5 flex h-full w-full max-w-142 flex-col gap-4 pb-8">
        <header className="flex items-center gap-2 px-4 d:px-0">
          <Link to={`/@${encodeURIComponent(user.handle)}`}>
            <Avatar
              src={
                avatarRenderCache?.derivatives?.md?.url ||
                avatarRenderCache?.original?.url
              }
              fallback={
                avatarRenderCache?.original?.blurhash ? (
                  <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
                ) : (
                  <DefaultProfileAvatar handle={user.handle} />
                )
              }
              className="size-6.5 rounded-md text-xs! text-foreground/60"
            />
          </Link>
          <div className="flex min-w-0 shrink items-center gap-4 truncate">
            <p className="py-0.5 text-base leading-none font-medium tracking-tight whitespace-nowrap text-foreground/90 @sm:tracking-normal">
              {user.displayName}
            </p>
            <h1 className="py-0.5 text-base leading-none font-normal text-muted-foreground/90">
              {t.menu}
            </h1>
          </div>
        </header>

        <div className="sticky top-0 z-10 bg-background-home px-4 pt-3.5 pb-2 d:px-0">
          <UserCurationTab t={t} />
        </div>

        <div className="overflow-hidden">
          {curations?.tab === activeTab &&
            curations.tab === 'positions' &&
            curations.items.map((position) => (
              <UserCurationPositionItem key={position.id} position={position} t={t} />
            ))}
          {curations?.tab === activeTab &&
            curations.tab === 'transactions' &&
            curations.items.map((transaction) => (
              <UserCurationTransactionItem
                key={transaction.id}
                transaction={transaction}
                t={t}
              />
            ))}

          {(isCurrentTabLoading || isLoadingMore) && <UserCurationsSkeleton />}

          {isEmpty && curations && (
            <p className="px-4 py-14 text-center text-sm text-muted-foreground">
              {t.empty[curations.tab]}
            </p>
          )}
        </div>

        {hasLoadError && (
          <p className="px-4 text-center text-sm text-destructive">{t.loadError}</p>
        )}

        {observerTarget &&
          curations?.tab === activeTab &&
          curations.cursor &&
          !hasLoadError &&
          !isLoadingMore && (
            <div ref={observerTarget} className="relative bottom-10 h-px w-px" />
          )}
      </div>
    </div>
  );
}

function UserCurationsSkeleton() {
  return (
    <div className="flex flex-col gap-4 px-4 py-4">
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-28" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
      </div>
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}
