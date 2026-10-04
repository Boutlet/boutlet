import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef } from 'react';
import { useRevalidator } from 'react-router';

import { Button } from '~/components/ui/primitives/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/primitives/dialog';
import { useLinkWallet } from '~/hooks/use-web3/use-link-wallet';
import { useUiTranslation } from '~/lib/i18n';
import { getListSession } from '~/lib/lists/list-session';

export function ConnectWalletDialog({
  userId,
  open,
  onOpenChange,
  onConnected,
}: {
  userId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConnected?: () => void | Promise<void>;
}) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const revalidator = useRevalidator();
  const { linkWallet, isPending, step, error, reset, cancel } = useLinkWallet({
    userId,
    revalidateOnSuccess: !onConnected,
  });
  const cancelButton = useRef<HTMLButtonElement>(null);
  const generation = useRef({ value: 0 });
  const submitting = useRef<symbol | null>(null);
  const statusId = useId();
  useEffect(() => {
    const lifecycle = generation.current;
    if (!open) {
      generation.current.value++;
      reset();
    }
    return () => {
      lifecycle.value++;
    };
  }, [open, reset]);
  const close = () => {
    if (!cancel()) return;
    generation.current.value++;
    onOpenChange(false);
  };
  const connect = async () => {
    if (!open || isPending || submitting.current) return;
    const attempt = Symbol('wallet-link');
    submitting.current = attempt;
    const current = generation.current.value;
    const session = getListSession(client);
    try {
      await linkWallet();
      if (generation.current.value !== current) return;
      // A new connection can start while the previous list refresh completes.
      if (submitting.current === attempt) submitting.current = null;
      onOpenChange(false);
      if (onConnected) {
        try {
          await onConnected();
        } finally {
          const latest = getListSession(client);
          if (
            latest.generation === session.generation &&
            latest.session?.viewerId === userId
          )
            await revalidator.revalidate();
        }
      }
    } catch {
      // The hook reports verification errors and leaves the dialog open to retry.
    } finally {
      if (submitting.current === attempt) submitting.current = null;
    }
  };
  const progress =
    step === 'connecting'
      ? ui('wallet.connecting')
      : step === 'challenging'
        ? ui('wallet.challenging')
        : step === 'signing'
          ? ui('wallet.signing')
          : step === 'verifying'
            ? ui('wallet.verifying')
            : null;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <DialogContent
        size="sm"
        initialFocus={cancelButton}
        closeButtonProps={{ disabled: isPending && step === 'verifying' }}
      >
        <DialogHeader>
          <DialogTitle>{ui('wallet.linkDialogTitle')}</DialogTitle>
          <DialogDescription>{ui('wallet.linkDialogDescription')}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <p className="text-sm text-muted-foreground">{ui('wallet.linkDialogNote')}</p>
          {isPending && progress && (
            <p id={statusId} role="status" aria-live="polite" className="text-sm">
              {progress}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger-text">
              {error.message}
            </p>
          )}
        </DialogBody>
        <DialogFooter>
          <Button
            ref={cancelButton}
            type="button"
            appearance="outline"
            tone="neutral"
            onClick={close}
            disabled={isPending && step === 'verifying'}
          >
            {ui('profile.cancel_19b2d')}
          </Button>
          <Button
            type="button"
            loading={isPending}
            disabled={isPending}
            aria-describedby={isPending ? statusId : undefined}
            onClick={() => void connect()}
          >
            {ui('wallet.linkAction')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
