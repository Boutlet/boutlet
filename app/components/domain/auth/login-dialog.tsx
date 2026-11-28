import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { useNavigate, useRevalidator } from 'react-router';

import Logo from '~/components/svg/logo.svg?react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '~/components/ui/primitives/dialog';
import { toast } from '~/components/ui/primitives/toast';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { authReturnPath } from '~/lib/auth/auth.api';
import { resetListSession } from '~/lib/lists/list-session';
import { closeLoginDialog, useLoginDialogStore } from '~/stores/use-login-dialog-store';

import { loginCopy } from './login-copy';
import { LoginForm } from './login-form';
import { useNativeAuth } from './native-auth-provider';

/** One global host, outside route pages and their virtualized lists. */
export function LoginDialog() {
  const { open, mode, sequence, trigger } = useLoginDialogStore();
  const root = useRootLoaderData();
  const language = root?.lang ?? 'en';
  const nativeAuth = useNativeAuth();
  const boutletApp = root?.boutletApp === true;
  const allowOAuth =
    !boutletApp ||
    (root?.mobileGoogleLoginEnabled === true && nativeAuth.googleAvailable);
  const allowApple =
    boutletApp && root?.mobileAppleLoginEnabled === true && nativeAuth.appleAvailable;
  const copy = loginCopy(language);
  const client = useQueryClient();
  const { revalidate } = useRevalidator();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const authenticated = useCallback(
    async (redirect: string) => {
      const path = authReturnPath(redirect, window.location.origin);
      if (new URL(path, window.location.origin).pathname === '/register') {
        closeLoginDialog();
        await navigate(path);
        return;
      }
      resetListSession(client);
      if (mode === 'switch-account') {
        // Identity changes must not reuse cached wallets, rewards or drafts.
        await client.cancelQueries();
        client.clear();
        if (
          path !==
          `${window.location.pathname}${window.location.search}${window.location.hash}`
        )
          await navigate(path, { replace: true });
      }
      await revalidate();
      closeLoginDialog();
      toast.add({ title: copy.success, tone: 'success' });
    },
    [client, copy.success, mode, navigate, revalidate],
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) closeLoginDialog();
      }}
      onOpenChangeComplete={(next) => {
        if (!next) setBusy(false);
      }}
    >
      <DialogContent
        size="md"
        className="max-w-md gap-7 px-6 py-9 t:px-10 t:py-10"
        portalProps={{ className: 'z-100' }}
        closeButtonProps={{ label: copy.close, disabled: busy }}
        finalFocus={() => (trigger?.isConnected ? trigger : false)}
      >
        <div className="space-y-4 text-center">
          <Logo aria-hidden="true" className="mx-auto h-9 w-auto max-w-full text-brand" />
          <DialogTitle className="text-2xl">{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </div>
        <LoginForm
          key={sequence}
          language={language}
          allowOAuth={allowOAuth}
          allowApple={allowApple}
          onNativeGoogle={boutletApp ? nativeAuth.startGoogle : undefined}
          onNativeApple={boutletApp ? nativeAuth.startApple : undefined}
          onBusyChange={setBusy}
          onAuthenticated={authenticated}
        />
        <p className="text-center text-xs leading-5 text-muted-foreground">
          {copy.footer}
        </p>
      </DialogContent>
    </Dialog>
  );
}
