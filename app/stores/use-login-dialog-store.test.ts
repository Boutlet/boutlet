import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  closeLoginDialog,
  openAccountSwitchDialog,
  openLoginDialog,
  useLoginDialogStore,
} from './use-login-dialog-store';

test('only the explicit account-switch entrypoint enables switch intent, never raw click arguments or a subsequent login', () => {
  const saved = ['document', 'HTMLElement'].map(
    (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
  );
  class Element {}
  Object.defineProperty(globalThis, 'HTMLElement', {
    configurable: true,
    value: Element,
  });
  const trigger = new Element();
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { activeElement: trigger },
  });
  try {
    closeLoginDialog();
    (openLoginDialog as (...args: unknown[]) => void)({ mode: 'switch-account' });
    assert.equal(useLoginDialogStore.getState().mode, 'login');
    assert.equal(useLoginDialogStore.getState().trigger, trigger);
    openAccountSwitchDialog();
    assert.equal(
      useLoginDialogStore.getState().mode,
      'login',
      'an already-open login cannot be upgraded',
    );
    closeLoginDialog();
    openAccountSwitchDialog();
    assert.equal(useLoginDialogStore.getState().mode, 'switch-account');
    closeLoginDialog();
    assert.equal(useLoginDialogStore.getState().mode, 'login');
    openLoginDialog();
    assert.equal(useLoginDialogStore.getState().mode, 'login');
  } finally {
    closeLoginDialog();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
