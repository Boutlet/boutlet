import { Check, Copy } from 'lucide-react';
import { useRef, useState } from 'react';

import type { UserAccountPreview } from '~/common/types/data.types';
import { DeleteIcon, EditIcon, MoreIcon, WalletIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import { toast } from '~/components/ui/primitives/toast';
import { getTimeAgo } from '~/lib/date';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';

export type WalletAccountAction = 'label' | 'primary' | 'remove';
export const walletAccountName = (account: UserAccountPreview) =>
  account.label || `${account.address.slice(0, 8)}…${account.address.slice(-6)}`;

export function WalletAccountItem({
  account,
  disabled,
  onAction,
}: {
  account: UserAccountPreview;
  disabled: boolean;
  onAction: (
    action: WalletAccountAction,
    account: UserAccountPreview,
    trigger: HTMLButtonElement | null,
  ) => void;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const handoffFocus = useRef(false);
  const name = walletAccountName(account);
  const provider =
    account.walletProvider === 'metamask' ? 'MetaMask' : account.walletProvider;
  const connectedAt = account.verifiedAt ?? account.createdAt;
  const requestAction = (action: WalletAccountAction) => {
    handoffFocus.current = true;
    setOpen(false);
    onAction(action, account, trigger.current);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(account.address);
      toast.add({ title: ui('profile.walletAddressCopied'), tone: 'success' });
    } catch {
      toast.add({ title: ui('profile.walletAddressCopyFailed'), tone: 'danger' });
    }
  };
  return (
    <li className="flex items-start gap-3 p-4">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-neutral-soft text-muted-foreground">
        <WalletIcon className="size-5" />
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="max-w-full truncate text-sm font-semibold" title={name}>
            {name}
          </h3>
          <span className="rounded-full bg-neutral-soft px-2 py-0.5 text-[11px] text-muted-foreground">
            {ui(
              account.kind === 'EOA' ? 'profile.walletExternal' : 'profile.walletSmart',
            )}
          </span>
          {account.isPrimary && (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-[11px] text-brand-text">
              <Check className="size-3" aria-hidden="true" />
              {ui('profile.walletPrimary')}
            </span>
          )}
        </div>
        <div className="flex min-w-0 items-center gap-1">
          <p
            className="min-w-0 truncate font-mono text-xs text-muted-foreground"
            title={account.address}
          >
            {account.address}
          </p>
          <Button
            type="button"
            size="xs"
            iconOnly
            appearance="ghost"
            tone="neutral"
            className="shrink-0 text-muted-foreground"
            aria-label={ui('profile.walletCopyAddress', { name })}
            title={ui('profile.walletCopyAddress', { name })}
            onClick={() => void copy()}
          >
            <Copy aria-hidden="true" className="size-3.5" />
          </Button>
        </div>
        {provider && (
          <p className="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
            <span>{provider}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={connectedAt} suppressHydrationWarning>
              {ui('profile.walletConnectedAt', {
                time: getTimeAgo(connectedAt, language),
              })}
            </time>
          </p>
        )}
      </div>
      <Menu
        open={open}
        onOpenChange={(next) => {
          if (next) handoffFocus.current = false;
          setOpen(next);
        }}
      >
        <MenuTrigger
          ref={trigger}
          disabled={disabled}
          aria-label={ui('profile.walletMoreOptions', { name })}
          appearance="unstyled"
          render={
            <Button
              size="sm"
              appearance="ghost"
              tone="neutral"
              iconOnly
              disabled={disabled}
            />
          }
        >
          <MoreIcon className="size-5" />
        </MenuTrigger>
        <MenuPortal>
          <MenuPositioner side="bottom" align="end" sideOffset={4} className="z-80">
            <MenuPopup
              finalFocus={() => (handoffFocus.current ? false : trigger.current)}
            >
              <MenuItem onClick={() => requestAction('label')}>
                <EditIcon />
                {ui('profile.walletEditLabel')}
              </MenuItem>
              {!account.isPrimary && (
                <MenuItem onClick={() => requestAction('primary')}>
                  <Check aria-hidden="true" />
                  {ui('profile.walletSetPrimary')}
                </MenuItem>
              )}
              <MenuItem
                tone="danger"
                disabled={account.isPrimary}
                title={
                  account.isPrimary ? ui('profile.walletPrimaryCannotRemove') : undefined
                }
                onClick={() => requestAction('remove')}
              >
                <DeleteIcon />
                {ui('profile.walletRemove')}
              </MenuItem>
              {account.isPrimary && (
                <p className="max-w-64 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                  {ui('profile.walletPrimaryCannotRemove')}
                </p>
              )}
            </MenuPopup>
          </MenuPositioner>
        </MenuPortal>
      </Menu>
    </li>
  );
}
