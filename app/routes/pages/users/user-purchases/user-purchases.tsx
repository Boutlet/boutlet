import { useCallback, useState } from 'react';
import {
  Link,
  type LoaderFunctionArgs,
  type MetaFunction,
  useLoaderData,
} from 'react-router';

import { userPurchasesPageLoader } from '~/.server/controllers/users/user-purchases.controller';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Skeleton } from '~/components/ui/skeleton';
import useObserver from '~/hooks/use-observer';
import { paywallPurchasesList } from '~/lib/api/purchases/purchases-list.api';
import type { PaywallPurchase } from '~/lib/api/purchases/types/purchase.types';
import { mergeMeta } from '~/lib/meta';

import PurchaseItem from './components/user-purchase-item';

export const loader = async (args: LoaderFunctionArgs) => {
  return userPurchasesPageLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  const mergedMeta = mergeMeta({ t: loaderData.t, matches });
  const withoutTitle = mergedMeta.filter((d) => !('title' in d));
  const withoutDescription = withoutTitle.filter(
    (d) => !('name' in d && d.name === 'description'),
  );
  return [
    ...withoutDescription,
    { title: loaderData.t.meta.title },
    {
      name: 'description',
      content: loaderData.t.meta.description,
    },
  ];
};

export default function UserPurchasesPage() {
  const loaderData = useLoaderData<typeof loader>();
  const { t, user, query, purchases: initialPurchases } = loaderData;
  const [purchases, setPurchases] = useState<PaywallPurchase[]>(
    initialPurchases.items as PaywallPurchase[],
  );
  const [cursor, setCursor] = useState(initialPurchases.cursor);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const morePurchases = useCallback(() => {
    if (!cursor || isLoadingMore) return;

    setIsLoadingMore(true);
    setLoadError(false);
    paywallPurchasesList({
      ...query,
      cursor,
      limit: query.limit ?? 40,
    })
      .then((response) => {
        if (response.ok === false) {
          setLoadError(true);
          console.error(
            response.data?.error?.message || 'Paywall purchases list fetch failed',
          );
          return;
        }
        setPurchases((prev) => [...prev, ...response.data.items]);
        setCursor(response.data.cursor);
      })
      .catch((error) => {
        setLoadError(true);
        console.error(error);
      })
      .finally(() => {
        setIsLoadingMore(false);
      });
  }, [cursor, isLoadingMore, query]);

  const { observerTarget } = useObserver(purchases, morePurchases, {
    threshold: 1,
    rootMargin: '120px',
  });

  const avatarRenderCache = user.currentAvatar?.renderCache;

  return (
    <div className="flex h-full w-full justify-center px-4 pt-10 d:px-0 d:pt-0">
      <div className="@container relative bottom-5 flex h-full w-full max-w-142 flex-col gap-4 pb-8">
        <div className="flex items-center gap-2">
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
        </div>

        <div className="overflow-hidden">
          {purchases.map((purchase) => (
            <PurchaseItem key={purchase.id} purchase={purchase} />
          ))}

          {purchases.length === 0 && (
            <p className="px-4 py-14 text-center text-sm text-muted-foreground">
              {t.empty}
            </p>
          )}

          {isLoadingMore && <PurchasesSkeleton />}
        </div>

        {loadError && (
          <p className="text-center text-sm text-destructive">{t.loadError}</p>
        )}

        {observerTarget && cursor && !isLoadingMore && (
          <div ref={observerTarget} className="relative bottom-10 h-px w-px" />
        )}
      </div>
    </div>
  );
}

function PurchasesSkeleton() {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-4">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3.5 w-1/2" />
      </div>
      <Skeleton className="h-4 w-20" />
    </div>
  );
}
