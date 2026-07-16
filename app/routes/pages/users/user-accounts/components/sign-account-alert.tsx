import { Loader } from 'lucide-react';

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
import { useLinkWallet } from '~/hooks/use-web3/use-link-wallet';

import useUserAccountsLoaderData from '../hooks/use-user-accounts-loader-data';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function SignAccountAlert({ open, onOpenChange }: Props) {
  const { t } = useUserAccountsLoaderData();
  const { linkWallet, isPending, reset } = useLinkWallet();

  const handleRegister = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isPending) return;
    linkWallet()
      .then(() => {
        onOpenChange(false);
        reset();
      })
      .catch(() => {
        // toast.promise 에서 에러 표시 — 알림은 열어 둔 채 재시도 가능
      });
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (isPending) return;
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.registerTitle}</AlertDialogTitle>
          <AlertDialogDescription>
            <p className="mt-2">{t.registerDescription1}</p>
            <p className="mt-2">{t.registerDescription2}</p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose
            render={(props) => (
              <Button
                {...props}
                size="md"
                variant="outline"
                disabled={isPending}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenChange(false);
                  reset();
                }}
              >
                {t.words.cancel}
              </Button>
            )}
          />
          <Button
            size="md"
            variant="primary"
            onClick={handleRegister}
            disabled={isPending}
          >
            {isPending && <Loader className="animate-spin" />}
            {t.registerAction}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
