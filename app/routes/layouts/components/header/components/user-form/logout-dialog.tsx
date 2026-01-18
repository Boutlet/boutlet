import { useState } from 'react';

import LoadingCheck from '~/components/motion/icons/loading-check';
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

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function LogoutDialog({ open, onOpenChange }: Props) {
  const { t } = useRootLoaderData();
  const [isLoading, setIsLoading] = useState(false);
  // * 로그아웃
  const handleLogout = () => {
    // fetcher.submit(
    //   {},
    //   {
    //     method: 'post',
    //     action: '/api/me/logout',
    //   },
    // );
    setIsLoading(true);
    fetch('/auth/me', { method: 'DELETE', credentials: 'include' })
      .then(() => {
        window.location.href = '/';
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="space-y-4">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.header.session.logout}</AlertDialogTitle>
          <AlertDialogDescription>
            <p className="text-sm text-muted-foreground">
              {t.header.session.confirmLogout}
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose
            render={(props) => (
              <Button size="md" variant="outline" disabled={isLoading} {...props}>
                {t.words.cancel}
              </Button>
            )}
          />
          <Button
            size="md"
            variant="destructive"
            onClick={handleLogout}
            disabled={isLoading}
          >
            {isLoading && (
              <LoadingCheck checked={false} isLoading={isLoading} className="pr-4" />
            )}
            {t.header.session.logout}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
