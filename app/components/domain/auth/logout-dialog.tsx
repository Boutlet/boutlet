import { useQueryClient } from '@tanstack/react-query';
import { LogOutIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate, useRevalidator } from 'react-router';

import {
  AlertDialog,
  AlertDialogContent,
  type AlertDialogContentProps,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogIcon,
  AlertDialogTitle,
} from '~/components/ui/primitives/alert-dialog';
import { Button } from '~/components/ui/primitives/button';
import { toast } from '~/components/ui/primitives/toast';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { logout } from '~/lib/auth/auth.api';
import { resetListSession } from '~/lib/lists/list-session';

import { logoutCopy } from './logout-copy';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  finalFocus?: AlertDialogContentProps['finalFocus'];
  redirectTo?: string;
}

/** Keep this host outside the menu popup so closing the menu cannot unmount it. */
export function LogoutDialog({ open, onOpenChange, finalFocus, redirectTo }: Props) {
  const copy = logoutCopy(useRootLoaderData()?.lang ?? 'en');
  const client = useQueryClient();
  const { revalidate } = useRevalidator();
  const navigate = useNavigate();
  const cancel = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const changeOpen = (next: boolean) => {
    if (pending.current) return;
    setError(false);
    onOpenChange(next);
  };
  const confirm = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(false);
    try {
      await logout();
      resetListSession(client);
      // Leave protected routes before their loaders observe the signed-out session.
      if (redirectTo) await navigate(redirectTo, { replace: true });
      await revalidate();
      onOpenChange(false);
      toast.add({ title: copy.success, tone: 'success' });
    } catch {
      setError(true);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={changeOpen}>
      <AlertDialogContent size="sm" initialFocus={cancel} finalFocus={finalFocus}>
        <AlertDialogHeader>
          <AlertDialogIcon>
            <LogOutIcon />
          </AlertDialogIcon>
          <AlertDialogHeading>
            <AlertDialogTitle>{copy.title}</AlertDialogTitle>
            <AlertDialogDescription>{copy.description}</AlertDialogDescription>
          </AlertDialogHeading>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="mt-4 text-sm text-danger-text">
            {copy.failed}
          </p>
        )}
        <AlertDialogFooter>
          <Button
            ref={cancel}
            appearance="outline"
            tone="neutral"
            disabled={busy}
            onClick={() => changeOpen(false)}
          >
            {copy.cancel}
          </Button>
          <Button loading={busy} disabled={busy} onClick={() => void confirm()}>
            {copy.logout}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
