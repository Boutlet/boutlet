import { useEffect, useMemo, useState } from 'react';
import { FiPlusCircle } from 'react-icons/fi';
import { Link, type LoaderFunctionArgs, type MetaFunction } from 'react-router';

import { userAccountsLoader } from '~/.server/controllers/users/user-accounts.controller';
import type { UserAccountPreview } from '~/common/types/data.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';
import useQueries from '~/hooks/use-queries';
import { mergeMeta } from '~/lib/meta';
import { cn } from '~/lib/utils';

import SignAccountAlert from './components/sign-account-alert';
import UserAccountItem from './components/user-account-item';
import UserAccountTab from './components/user-account-tab';
import useUserAccountsLoaderData from './hooks/use-user-accounts-loader-data';

export const loader = async (args: LoaderFunctionArgs) => {
  return userAccountsLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  const mergedMeta = mergeMeta({ t: loaderData.t, matches });
  const withoutTitle = mergedMeta.filter((d) => !('title' in d));
  const withoutDescription = withoutTitle.filter(
    (d) => !('name' in d && d.name === 'description'),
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

export default function UserAccountsPage() {
  const { t, user, accounts: initialAccounts } = useUserAccountsLoaderData();
  const [isLoading, setIsLoading] = useState(true);
  const [accounts, setAccounts] = useState<UserAccountPreview[] | null>(null);
  const [_cursor, setCursor] = useState<string | null>(null);
  useEffect(() => {
    if (!initialAccounts || !(initialAccounts instanceof Promise)) return;
    initialAccounts
      .then((data) => {
        if (!data.items) return;
        setAccounts(data.items as any);
        setCursor(data.cursor ?? null);
      })
      .catch((error) => console.error(error))
      .finally(() => setIsLoading(false));
  }, [initialAccounts]);

  // 지갑 서명 등록 알림 팝업
  const [open, setOpen] = useState(false);

  const handleRemoveAccount = (account: UserAccountPreview) => {
    setAccounts((prev) => prev?.filter((item) => item.id !== account.id) ?? null);
  };
  const handleEditAccountLabel = (account: UserAccountPreview) => {
    setAccounts(
      (prev) => prev?.map((item) => (item.id === account.id ? account : item)) ?? null,
    );
  };
  const handleSetPrimaryAccount = (account: UserAccountPreview) => {
    setAccounts(
      (prev) =>
        prev?.map((item) =>
          item.id === account.id ? account : { ...item, isPrimary: false },
        ) ?? null,
    );
  };

  const [queries] = useQueries<{ kind?: string }>();
  const emptyMessage = useMemo(() => {
    if (queries.kind === 'EOA') return t.emptyEoa;
    if (queries.kind === 'SMART_ACCOUNT') return t.emptySmartAccount;
    return t.emptyAddress;
  }, [t, queries.kind]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAccounts(null);
  }, [queries.kind]);

  const avatarRenderCache = user.currentAvatar?.renderCache;

  return (
    <div className="flex h-full w-full justify-center px-4 pt-10 d:px-0 d:pt-0">
      <div className="@container relative bottom-5 flex h-full w-full max-w-142 flex-col gap-4">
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
            <p className="py-0.5 text-base leading-none text-muted-foreground/90">
              {t.menu}
            </p>
          </div>
        </div>

        <div
          className={cn(
            'sticky top-0 z-10 rounded-md bg-background-home pt-3.5 transition-shadow duration-75',
          )}
        >
          <div>
            <div className="mb-2 flex justify-between">
              <UserAccountTab />
              <Button size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
                <FiPlusCircle className="size-3.5" />
                {t.registerEoa}
              </Button>
            </div>
          </div>
        </div>

        {/* 주소 목록 */}
        <div className="flex flex-col">
          {accounts?.map((account) => (
            <UserAccountItem
              key={account.id}
              account={account}
              onEditAccountLabel={handleEditAccountLabel}
              onAccountRemove={handleRemoveAccount}
              onSetPrimaryAccount={handleSetPrimaryAccount}
            />
          ))}
          {(!accounts || isLoading) && <UserAccountsSkeleton />}
          {accounts?.length === 0 && !isLoading && (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </p>
          )}
          {/* {observerTarget && cursor && (
            <div ref={observerTarget} className="relative bottom-10 h-px w-px" />
          )} */}
        </div>
      </div>

      <SignAccountAlert open={open} onOpenChange={setOpen} />
    </div>
  );
}

function UserAccountsSkeleton() {
  return (
    <div className="flex h-[50.5px] items-center">
      <Skeleton className="ml-3 h-6 w-1/2" />
    </div>
  );
}
