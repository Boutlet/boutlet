import { Loader } from 'lucide-react';
import { useMemo, useState } from 'react';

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
import { Input } from '~/components/ui/input';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { accountsUpdateLabel } from '~/lib/api/accounts/accounts.api';

import useUserAccountsLoaderData from '../hooks/use-user-accounts-loader-data';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: UserAccountPreview;
  onEditAccountLabel: (account: UserAccountPreview) => void;
}

export default function EditAccountLabelAlert({
  open,
  onOpenChange,
  account,
  onEditAccountLabel,
}: Props) {
  const { user } = useRootLoaderData();
  const { t } = useUserAccountsLoaderData();
  const toast = useToast();

  const [label, setLabel] = useState(account.label || '');

  const nextLabel = useMemo(() => label.trim() || null, [label]);
  const isUnchanged = nextLabel === (account.label || null);

  const [isFetching, setIsFetching] = useState(false);

  const handleSaveLabel = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    if (!user || !account || isFetching || isUnchanged) return;
    setIsFetching(true);
    accountsUpdateLabel(account.id, { label: nextLabel })
      .then(({ ok, data }) => {
        if (ok === false) {
          toast.add({
            title: data?.error?.message || t.editAddressError,
            type: 'error',
          });
          return;
        }
        onEditAccountLabel(data);
        onOpenChange(false);
        toast.add({
          title: t.editAddressSuccess,
          type: 'success',
        });
      })
      .catch((error) => console.error(error))
      .finally(() => setIsFetching(false));
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.editAddressLabel}</AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">{t.editAddressDescription}</p>
          </AlertDialogDescription>
          <Input
            value={label}
            placeholder={t.editAddressPlaceholder}
            maxLength={100}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSaveLabel(e);
              }
            }}
          />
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
            variant="primary"
            onClick={handleSaveLabel}
            disabled={isFetching || isUnchanged}
          >
            {isFetching && <Loader className="animate-spin" />}
            {t.words.save}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
