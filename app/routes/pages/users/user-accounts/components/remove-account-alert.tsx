import { Loader } from 'lucide-react';
import { useState } from 'react';

import type { UserAccountPreview } from '~/common/types/data.types';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { accountsDelete } from '~/lib/api/accounts/accounts.api';
import { debounce, interpolate, truncateString } from '~/lib/utils';

import useUserAccountsLoaderData from '../hooks/use-user-accounts-loader-data';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: UserAccountPreview;
  onAccountRemove: (account: UserAccountPreview) => void;
}

export default function RemoveAccountAlert({
  open,
  onOpenChange,
  account,
  onAccountRemove,
}: Props) {
  const { user } = useRootLoaderData();
  const { t } = useUserAccountsLoaderData();
  const toast = useToast();

  const [isFetching, setIsFetching] = useState(false);
  const removeAccount = debounce(() => {
    if (isFetching) return;
    setIsFetching(true);
    accountsDelete(account.id)
      .then(({ ok, data }) => {
        if (ok === false) {
          toast.add({
            title: data?.error?.message || t.removeAddressError,
            type: 'error',
          });
          return;
        }
        onAccountRemove(account);
        onOpenChange(false);
        toast.add({
          title: t.removeAddressSuccess,
          type: 'success',
        });
      })
      .catch((error) => console.error(error))
      .finally(() => setIsFetching(false));
  }, 300);

  const handleRemoveAccount = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || !account) return;
    removeAccount();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.removeAddress}</AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">
              {interpolate(t.removeAddressDesc, {
                address: truncateString(account.address, 24),
              })}
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose
            render={(props) => (
              <Button
                {...props}
                size="md"
                variant="outline"
                disabled={isFetching}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenChange(false);
                }}
              >
                {t.words.cancel}
              </Button>
            )}
          />
          <Button
            size="md"
            variant="destructive"
            onClick={handleRemoveAccount}
            disabled={isFetching}
          >
            {isFetching && <Loader className="animate-spin" />}
            {t.words.remove}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
