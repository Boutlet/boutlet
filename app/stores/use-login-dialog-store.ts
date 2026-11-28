import { create } from 'zustand';

type LoginDialogState = {
  open: boolean;
  mode: 'login' | 'switch-account';
  sequence: number;
  trigger: HTMLElement | null;
};

export const useLoginDialogStore = create<LoginDialogState>(() => ({
  open: false,
  mode: 'login',
  sequence: 0,
  trigger: null,
}));

/** Callable from any component or client-side authentication guard. */
export function openLoginDialog() {
  openDialog('login');
}

/** Open the login dialog in account-switch mode. */
export function openAccountSwitchDialog() {
  openDialog('switch-account');
}

function openDialog(mode: LoginDialogState['mode']) {
  if (typeof document === 'undefined' || useLoginDialogStore.getState().open) return;
  useLoginDialogStore.setState((state) => ({
    open: true,
    mode,
    sequence: state.sequence + 1,
    trigger:
      document.activeElement instanceof HTMLElement ? document.activeElement : null,
  }));
}
export function closeLoginDialog() {
  useLoginDialogStore.setState({ open: false, mode: 'login' });
}
