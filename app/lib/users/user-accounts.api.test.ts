import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { UserAccountPreview } from '~/common/types/data.types';

import {
  accountsKey,
  isUserAccountPreview,
  listUserAccounts,
  normalizeUserAccountLabel,
  removeUserAccount,
  setPrimaryUserAccount,
  updateUserAccountLabel,
  WalletAccountsError,
} from './user-accounts.api';

const account: UserAccountPreview = {
  id: 'wallet-1',
  caip: 'eip155:91342',
  address: `0x${'a'.repeat(40)}`,
  kind: 'EOA',
  isPrimary: false,
  label: null,
  verifiedAt: '2026-10-05T00:00:00.000Z',
  createdAt: '2026-10-04T00:00:00.000Z',
  updatedAt: '2026-10-05T00:00:00.000Z',
};
const page = { items: [account], cursor: null };
const revoked = {
  ...account,
  caip: `${account.caip}:revoked:2026-10-05T01:00:00.000Z`,
};
const signal = () => new AbortController().signal;

it('scopes management query keys by viewer and kind without putting viewer IDs into the API', () => {
  assert.deepEqual(accountsKey('viewer'), [
    'lists',
    'user-accounts',
    { viewerId: 'viewer' },
    { kind: null },
  ]);
  assert.deepEqual(
    accountsKey('viewer', 'SMART_ACCOUNT').slice(0, 3),
    accountsKey('viewer').slice(0, 3),
  );
  assert.notDeepEqual(accountsKey('viewer', 'EOA'), accountsKey('other', 'EOA'));
});

it('fetches a private ordered page with encoded cursor and optional kind using a bounded signal', async (t) => {
  const deadlines: number[] = [];
  t.mock.method(AbortSignal, 'timeout', (milliseconds: number) => {
    deadlines.push(milliseconds);
    return signal();
  });
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (path: string, init: RequestInit) => {
      assert.equal(init.method, 'GET');
      assert.equal(init.credentials, 'include');
      assert.equal(init.cache, 'no-store');
      assert.equal(init.redirect, 'error');
      assert.ok(init.signal instanceof AbortSignal);
      assert.equal(init.body, undefined);
      const url = new URL(path, 'https://boutlet.test');
      assert.equal(url.pathname, '/api/accounts/');
      assert.equal(url.searchParams.get('limit'), '40');
      assert.equal(url.searchParams.get('orderBy'), 'desc');
      assert.equal(url.searchParams.get('cursor'), 'cursor/+=');
      assert.equal(url.searchParams.has('viewerId'), false);
      assert.equal(url.searchParams.has('userId'), false);
      const kind = url.searchParams.get('kind');
      return Response.json(
        kind === 'SMART_ACCOUNT'
          ? { ...page, items: [{ ...account, kind: 'SMART_ACCOUNT' }] }
          : page,
      );
    },
  );
  assert.deepEqual(await listUserAccounts(undefined, 'cursor/+=', signal()), page);
  assert.equal(
    (await listUserAccounts('SMART_ACCOUNT', 'cursor/+=', signal())).items[0].kind,
    'SMART_ACCOUNT',
  );
  assert.deepEqual(deadlines, [15_000, 15_000]);
  assert.equal(fetch.mock.callCount(), 2);
});

it('trims labels, accepts exactly 100 characters, and sends empty labels as null', async (t) => {
  const values = ['  Home wallet  ', '   ', 'x'.repeat(100), null];
  const bodies: unknown[] = [];
  t.mock.method(globalThis, 'fetch', async (path: string, init: RequestInit) => {
    assert.equal(path, '/api/accounts/wallet-1/label');
    assert.equal(init.method, 'PUT');
    assert.equal(init.credentials, 'include');
    assert.equal(init.cache, 'no-store');
    assert.equal(init.redirect, 'error');
    assert.equal(new Headers(init.headers).get('Content-Type'), 'application/json');
    const body = JSON.parse(init.body as string);
    bodies.push(body);
    return Response.json({ ...account, label: body.label });
  });
  for (const value of values)
    assert.equal(
      (await updateUserAccountLabel(account.id, value, signal())).label,
      value === null ? null : normalizeUserAccountLabel(value),
    );
  assert.deepEqual(bodies, [
    { label: 'Home wallet' },
    { label: null },
    { label: 'x'.repeat(100) },
    { label: null },
  ]);
  assert.equal(normalizeUserAccountLabel('  '.repeat(100)), null);
  assert.throws(() => normalizeUserAccountLabel('x'.repeat(101)), WalletAccountsError);
});

it('confirms the primary flag and the soft-deletion CAIP returned by the existing endpoints', async (t) => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (path: string, init: RequestInit) => {
      assert.equal(init.credentials, 'include');
      assert.equal(init.cache, 'no-store');
      assert.equal(init.redirect, 'error');
      assert.equal(init.body, undefined);
      if (init.method === 'PUT') {
        assert.equal(path, '/api/accounts/wallet-1/primary');
        return Response.json({ ...account, isPrimary: true });
      }
      assert.equal(path, '/api/accounts/wallet-1');
      assert.equal(init.method, 'DELETE');
      return Response.json(revoked);
    },
  );
  assert.equal((await setPrimaryUserAccount(account.id, signal())).isPrimary, true);
  assert.deepEqual(await removeUserAccount(account.id, signal()), revoked);
  assert.equal(fetch.mock.callCount(), 2);
});

it('rejects malformed or stalled pages, duplicate IDs, revoked rows and filter mismatches', async (t) => {
  let value: unknown;
  t.mock.method(globalThis, 'fetch', async () => Response.json(value));
  for (value of [
    {},
    null,
    { ...page, cursor: undefined },
    { ...page, cursor: '' },
    { ...page, cursor: 'same' },
    { items: [], cursor: 'next' },
    { ...page, items: [null] },
    { ...page, items: [account, account] },
    { ...page, items: [revoked] },
    { ...page, items: [{ ...account, kind: 'SMART_ACCOUNT' }] },
    { ...page, items: [{ ...account, label: 42 }] },
    { ...page, items: [{ ...account, verifiedAt: 'today' }] },
    { ...page, items: [{ ...account, isPrimary: 'true' }] },
    { ...page, items: [{ ...account, createdAt: 'invalid' }] },
    { ...page, items: [{ ...account, caip: 'eip155:91342:untrusted' }] },
    { ...page, items: [{ ...account, address: 'not-an-evm-address' }] },
    {
      ...page,
      items: Array.from({ length: 41 }, (_, index) => ({
        ...account,
        id: `wallet-${index}`,
      })),
    },
  ])
    await assert.rejects(listUserAccounts('EOA', 'same', signal()), WalletAccountsError);
  value = { items: [], cursor: null };
  assert.deepEqual(await listUserAccounts(undefined, null, signal()), value);
});

it('preserves unknown valid chains and nullable fields but excludes private response fields', async (t) => {
  const value = {
    ...account,
    caip: 'eip155:999999',
    label: null,
    verifiedAt: null,
    userId: 'private-owner',
    extra: { nonce: 'secret', signature: 'secret' },
  };
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ...page, items: [value], extra: 'private' }),
  );
  assert.equal(isUserAccountPreview(value), true);
  assert.equal(
    isUserAccountPreview({ ...value, caip: 'eip155:9007199254740992' }),
    false,
  );
  assert.equal(isUserAccountPreview({ ...value, caip: 'eip155:01' }), false);
  assert.equal(isUserAccountPreview({ ...value, caip: ' eip155:1' }), false);
  assert.equal(isUserAccountPreview({ ...value, caip: 'eip155:1\n' }), false);
  assert.equal(
    isUserAccountPreview({
      ...value,
      caip: 'cosmos:cosmoshub-4',
      address: 'cosmos1publicaddress',
    }),
    true,
  );
  const result = await listUserAccounts(undefined, null, signal());
  assert.deepEqual(result, {
    items: [{ ...account, caip: value.caip, verifiedAt: null }],
    cursor: null,
  });
  assert.equal('userId' in result.items[0], false);
  assert.equal('extra' in result.items[0], false);
});

it('never accepts a mutation response for a different wallet or an unconfirmed mutation', async (t) => {
  let value: unknown;
  t.mock.method(globalThis, 'fetch', async () => Response.json(value));
  for (value of [
    { ...account, id: 'other', label: 'Home' },
    { ...account, label: 'Wrong' },
    revoked,
    null,
  ])
    await assert.rejects(
      updateUserAccountLabel(account.id, 'Home', signal()),
      WalletAccountsError,
    );
  for (value of [{ ...account, id: 'other', isPrimary: true }, account, revoked, {}])
    await assert.rejects(
      setPrimaryUserAccount(account.id, signal()),
      WalletAccountsError,
    );
  for (value of [
    { ...revoked, id: 'other' },
    account,
    { ...revoked, isPrimary: true },
    { ...revoked, caip: 'eip155:1:revoked:invalid' },
  ])
    await assert.rejects(removeUserAccount(account.id, signal()), WalletAccountsError);
});

it('reports status-specific errors without retries or exposing provider HTML/raw messages', async (t) => {
  let status = 401;
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('<script>secret error</script>', { status }),
  );
  const messages: string[] = [];
  for (status of [401, 403, 500]) {
    await assert.rejects(
      listUserAccounts(undefined, null, signal()),
      (error: WalletAccountsError) => {
        assert.equal(error.status, status);
        assert.doesNotMatch(error.message, /secret|script/);
        messages.push(error.message);
        return true;
      },
    );
  }
  assert.equal(new Set(messages).size, 3);
  assert.equal(fetch.mock.callCount(), 3);
});

it('rejects unsafe IDs, invalid list inputs and oversized labels before any network request', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(page));
  for (const id of [
    '',
    '../other',
    'wallet/other',
    'wallet?admin=1',
    'x'.repeat(33),
    'wallet\n',
  ]) {
    await assert.rejects(updateUserAccountLabel(id, 'Home', signal()));
    await assert.rejects(setPrimaryUserAccount(id, signal()));
    await assert.rejects(removeUserAccount(id, signal()));
  }
  await assert.rejects(updateUserAccountLabel(account.id, 'x'.repeat(101), signal()));
  await assert.rejects(listUserAccounts('ALL' as never, null, signal()));
  await assert.rejects(listUserAccounts(undefined, '', signal()));
  await assert.rejects(listUserAccounts(undefined, 'cursor\ninvalid', signal()));
  assert.equal(fetch.mock.callCount(), 0);
});

it('does not send aborted requests or accept a successful response after caller cancellation', async (t) => {
  const controller = new AbortController();
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    controller.abort();
    return Response.json(page);
  });
  await assert.rejects(listUserAccounts(undefined, null, AbortSignal.abort()), {
    name: 'AbortError',
  });
  await assert.rejects(removeUserAccount(account.id, AbortSignal.abort()), {
    name: 'AbortError',
  });
  assert.equal(fetch.mock.callCount(), 0);
  await assert.rejects(listUserAccounts(undefined, null, controller.signal), {
    name: 'AbortError',
  });
  assert.equal(fetch.mock.callCount(), 1);
});

it('preserves nullable wallet providers across list and mutation responses without inventing legacy values', async (t) => {
  let walletProvider: string | null | undefined;
  t.mock.method(globalThis, 'fetch', async (path: string, init: RequestInit) => {
    const value = {
      ...account,
      ...(walletProvider !== undefined && { walletProvider }),
    };
    if (init.method === 'GET') return Response.json({ ...page, items: [value] });
    if (path.endsWith('/label')) return Response.json({ ...value, label: 'Home' });
    if (path.endsWith('/primary')) return Response.json({ ...value, isPrimary: true });
    return Response.json({ ...revoked, ...value, caip: revoked.caip });
  });
  for (walletProvider of [undefined, null, 'metamask', 'future-wallet', 'x'.repeat(64)]) {
    const listed = (await listUserAccounts(undefined, null, signal())).items[0];
    const labeled = await updateUserAccountLabel(account.id, 'Home', signal());
    const primary = await setPrimaryUserAccount(account.id, signal());
    const removed = await removeUserAccount(account.id, signal());
    for (const value of [listed, labeled, primary, removed]) {
      assert.equal(value.walletProvider, walletProvider);
      assert.equal(Object.hasOwn(value, 'walletProvider'), walletProvider !== undefined);
      assert.equal(
        isUserAccountPreview(
          walletProvider === undefined ? account : { ...account, walletProvider },
        ),
        true,
      );
    }
  }
});

it('rejects malformed wallet providers instead of hiding invalid list or mutation responses', async (t) => {
  let walletProvider: unknown;
  t.mock.method(globalThis, 'fetch', async (_path: string, init: RequestInit) => {
    const value = { ...account, label: 'Home', walletProvider };
    return Response.json(init.method === 'GET' ? { ...page, items: [value] } : value);
  });
  for (walletProvider of [
    42,
    false,
    {},
    [],
    '',
    ' metamask',
    'metamask ',
    'meta\nmask',
    'meta\u0000mask',
    'x'.repeat(65),
  ]) {
    assert.equal(isUserAccountPreview({ ...account, walletProvider }), false);
    await assert.rejects(
      listUserAccounts(undefined, null, signal()),
      WalletAccountsError,
    );
    await assert.rejects(
      updateUserAccountLabel(account.id, 'Home', signal()),
      WalletAccountsError,
    );
  }
});
