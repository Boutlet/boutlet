import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { type TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { runInNewContext } from 'node:vm';

import { QueryClient } from '@tanstack/react-query';
import ts from 'typescript';

import type { ProtectedPaywallContentResponse } from '~/hooks/use-web3/types/protected.types';
import {
  isWalletRequestCancelled,
  PaywallPaymentPendingError,
  PaywallPaymentRejectedError,
} from '~/hooks/use-web3/utils/paywall-payment';
import type {
  DraftBundlePaywall,
  LockedPaywall,
  LockedPaywallOption,
} from '~/lib/api/posts/types/post.types';
import { resetListSession, setListSession } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import type { HomePostsResources } from '~/lib/posts/home-posts.types';
import {
  createPaywallContentActions,
  createPublicPaywallContentActions,
} from '~/lib/posts/paywall-content';
import { paywallReservationTerminal } from '~/lib/posts/paywall-reservation';
import { getPaywallSaleState } from '~/lib/posts/paywall-sale-status';
import { postDetailKey, toPostDetailPage } from '~/lib/posts/post-detail';

type Node = { type: unknown; props: Record<string, any>; key?: string };
type Effect = { cleanup?: () => void; setup: () => void | (() => void); deps: unknown[] };
const target = { postId: 'post', key: 'paid' };
const scope = { viewerId: 'reader', language: 'ko' };
const option = { id: 'asset', isActive: true, isDefault: true } as LockedPaywallOption;
const locked = { ...target, id: 'wall', options: [option] } as LockedPaywall;
const inventoryReservedHint =
  'Other buyers have reserved all remaining units. Check availability again in a moment.';
const paywall = {
  ...target,
  id: 'wall',
  structure: { version: 1, blocks: [] },
} as DraftBundlePaywall;
const bundle: ProtectedPaywallContentResponse = {
  paywallsByKey: { paid: paywall },
  filesById: {},
  codeHtmlsById: {},
};
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

/** Run the production controller and its event handlers with the real Query cache;
 * replace only browser/React hooks and the payment transport, never issue payments. */
function harness(
  t: TestContext,
  {
    cached = true,
    viewerId = scope.viewerId as string | null,
    unmountOnUnlock = true,
    lockedPaywall = locked,
  } = {},
) {
  const client = new QueryClient();
  const currentScope = { ...scope, viewerId };
  setListSession(client, currentScope);
  t.after(() => client.clear());
  const key = postDetailKey(currentScope, target.postId);
  if (cached)
    client.setQueryData(key, {
      pages: [
        toPostDetailPage(
          { post: { id: target.postId }, lockedPaywallsByKey: { paid: lockedPaywall } },
          target.postId,
        ),
      ],
      pageParams: [null],
    });
  const payment = deferred<ProtectedPaywallContentResponse>();
  const reload = deferred<ProtectedPaywallContentResponse>();
  const canonical = deferred<Response>();
  const fetch = t.mock.method(globalThis, 'fetch', async () => canonical.promise);
  const calls = { pay: 0, reload: 0, login: 0, updatesAfterUnmount: 0 };
  const values: any[] = [],
    effects: Effect[] = [],
    pending: number[] = [];
  let index = 0,
    effectIndex = 0,
    unmounted = false,
    status = 'idle';
  let tree: Node;
  const Pending = PaywallPaymentPendingError;
  const copy = {
    cancelled: 'cancelled',
    failed: 'failed',
    inventoryReservedHint,
    retryFailed: 'retryFailed',
    serviceUnavailable: 'serviceUnavailable',
  };
  const hooks = {
    useCallback: (callback: unknown) => callback,
    useState(initial: unknown) {
      const i = index++;
      if (!(i in values)) values[i] = typeof initial === 'function' ? initial() : initial;
      return [
        values[i],
        (next: unknown) => {
          if (unmounted) calls.updatesAfterUnmount++;
          values[i] = typeof next === 'function' ? next(values[i]) : next;
        },
      ];
    },
    useRef(initial: unknown) {
      const i = index++;
      if (!(i in values)) values[i] = { current: initial };
      return values[i];
    },
    useEffect(setup: Effect['setup'], deps: unknown[]) {
      const i = effectIndex++;
      if (!effects[i] || deps.some((dep, j) => !Object.is(dep, effects[i].deps[j]))) {
        effects[i] = { setup, deps, cleanup: effects[i]?.cleanup };
        pending.push(i);
      }
    },
  };
  const exports: Record<string, (props: unknown) => Node> = {};
  const source = ts.transpileModule(
    readFileSync(new URL('./post-locked-paywall.tsx', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  runInNewContext(source + '\nexports.TestSession = PaywallPurchaseSession;', {
    exports,
    Error,
    window: new EventTarget(),
    require(id: string) {
      if (id === 'react') return hooks;
      if (id === 'react/jsx-runtime')
        return {
          jsx: (type: unknown, props: Node['props'], key?: string) => ({
            type,
            props,
            key,
          }),
          jsxs: (type: unknown, props: Node['props'], key?: string) => ({
            type,
            props,
            key,
          }),
        };
      if (id === '@tanstack/react-query') return { useQueryClient: () => client };
      if (id === '~/components/domain/post/paywall/paywall-purchase-card')
        return { PaywallPurchaseCard: 'purchase-card' };
      if (id === '~/components/domain/post/paywall/use-paywall-sale-state')
        return { usePaywallSaleState: getPaywallSaleState };
      if (id === '~/lib/posts/paywall-sale-status') return { getPaywallSaleState };
      if (id === '~/lib/posts/paywall-reservation') return { paywallReservationTerminal };
      if (id === '~/components/domain/post/paywall/paywall-reader-copy')
        return { usePaywallReaderCopy: () => copy };
      if (id === '~/hooks/use-root-loader-data')
        return {
          __esModule: true,
          default: () => ({ user: viewerId ? { id: viewerId } : null, lang: 'ko' }),
        };
      if (id === '~/hooks/use-web3/use-x402-boutlet-payment')
        return {
          PaywallPaymentPendingError: Pending,
          PaywallPaymentRejectedError,
          isWalletRequestCancelled,
          useX402BoutletPayment: () => ({
            status,
            paymentPaywallContent: () => {
              calls.pay++;
              return payment.promise;
            },
            reloadPaywallContent: () => {
              calls.reload++;
              return reload.promise;
            },
            checkPaywallReservation: async () => ({ reservation: null }),
          }),
        };
      if (id === '~/lib/posts/paywall-content')
        return { createPaywallContentActions, createPublicPaywallContentActions };
      if (id === '~/stores/use-login-dialog-store')
        return {
          openLoginDialog: () => {
            calls.login++;
          },
        };
      if (id === '../../utils/post-media')
        return { resolvePostImage: () => ({ sources: [], fullscreenUrl: undefined }) };
      throw new Error('Unexpected import: ' + id);
    },
  });
  const render = () => {
    index = 0;
    effectIndex = 0;
    tree = exports.TestSession({
      lockedPaywall,
      filesById: {},
      viewerId,
      language: 'ko',
      initialStage: 'preview',
      onLogin: () => {
        calls.login++;
      },
    });
    for (const i of pending.splice(0)) {
      effects[i].cleanup?.();
      effects[i].cleanup = effects[i].setup() || undefined;
    }
    return tree.props;
  };
  const unmount = () => {
    if (unmounted) return;
    unmounted = true;
    effects.forEach((effect) => effect.cleanup?.());
  };
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    const data = event.query.state.data as
      | InfiniteListData<{ id: string }, HomePostsResources>
      | undefined;
    if (unmountOnUnlock && data?.pages?.[0]?.resources.paywallsByPostId.post?.paid)
      unmount();
  });
  t.after(() => {
    unsubscribe();
    unmount();
  });
  render();
  return {
    client,
    key,
    calls,
    payment,
    reload,
    canonical,
    fetch,
    Pending,
    render,
    unmount,
    setStatus: (next: string) => {
      status = next;
    },
    read: () =>
      client.getQueryData<InfiniteListData<{ id: string }, HomePostsResources>>(key),
    props: () => tree.props,
  };
}

test('anonymous purchase opens login without issuing any payment or protected read', (t) => {
  const h = harness(t, { viewerId: null });
  h.props().onPurchase();
  assert.equal(h.calls.login, 1);
  assert.equal(h.calls.pay, 0);
  assert.equal(h.calls.reload, 0);
  assert.equal(h.fetch.mock.callCount(), 0);
});

test('duplicate confirmation clicks issue one payment; canonical translations finish after the locked card unmounts', async (t) => {
  const h = harness(t);
  h.props().onPurchase();
  assert.equal(h.render().stage, 'options');
  h.props().onPay();
  h.props().onPay();
  assert.equal(h.calls.pay, 1);
  assert.equal(h.render().stage, 'loading');
  h.setStatus('signing');
  assert.equal(h.render().stage, 'signing');
  h.payment.resolve(bundle);
  await setImmediate();
  assert.ok(h.read()!.pages[0].resources.paywallsByPostId.post.paid);
  assert.equal(h.fetch.mock.callCount(), 1);
  const translated = { paragraph: { ko: { text: '구매한 본문' } } };
  h.canonical.resolve(
    Response.json({
      post: { id: 'post' },
      ...bundle,
      paywallsByKey: { paid: { ...paywall, i18nByBlockId: translated } },
    }),
  );
  await setImmediate();
  assert.deepEqual(
    h.read()!.pages[0].resources.paywallsByPostId.post.paid.i18nByBlockId,
    translated,
  );
  assert.equal(h.calls.updatesAfterUnmount, 0);
});

test('wallet cancellation returns to selected options without a protected-content refresh', async (t) => {
  const h = harness(t);
  h.props().onPay();
  h.payment.reject(new Error('User rejected the request.'));
  await setImmediate();
  assert.equal(h.render().stage, 'options');
  assert.equal(h.props().error, 'cancelled');
  assert.equal(h.props().optionId, 'asset');
  assert.equal(h.fetch.mock.callCount(), 0);
});

test('uncertain settlement recovers through a read-only request and never starts a second payment', async (t) => {
  const h = harness(t);
  h.props().onPay();
  h.payment.reject(new h.Pending('pending'));
  await setImmediate();
  assert.equal(h.render().stage, 'recovery');
  assert.equal(h.props().recovery, 'pending');
  h.props().onRetry();
  h.props().onRetry();
  assert.equal(h.calls.reload, 1);
  assert.equal(h.calls.pay, 1);
  h.reload.resolve(bundle);
  h.canonical.resolve(Response.json({ post: { id: 'post' }, ...bundle }));
  await setImmediate();
  assert.ok(h.read()!.pages[0].resources.paywallsByPostId.post.paid);
  assert.equal(h.calls.updatesAfterUnmount, 0);
});

test('confirmed payment with no matching cache presents reload, preserving the no-repayment path', async (t) => {
  const h = harness(t, { cached: false });
  h.props().onPay();
  h.payment.resolve(bundle);
  h.canonical.resolve(new Response(null, { status: 503 }));
  await setImmediate();
  assert.equal(h.render().stage, 'recovery');
  assert.equal(h.props().recovery, 'content');
  h.props().onRetry();
  h.reload.reject(new Error('network unavailable'));
  await setImmediate();
  assert.equal(h.render().error, 'retryFailed');
  assert.equal(h.calls.pay, 1);
  assert.equal(h.calls.reload, 1);
  assert.equal(h.read(), undefined);
});

test('a late confirmed payment after account reset cannot populate the new session', async (t) => {
  const h = harness(t);
  h.props().onPay();
  h.unmount();
  resetListSession(h.client, false);
  setListSession(h.client, { viewerId: 'different-reader', language: 'ko' });
  h.payment.resolve(bundle);
  await setImmediate();
  assert.equal(h.read(), undefined);
  assert.equal(h.fetch.mock.callCount(), 0);
  assert.equal(h.calls.updatesAfterUnmount, 0);
});

test('confirmed merged content never switches to recovery while React unmount is delayed', async (t) => {
  const h = harness(t, { unmountOnUnlock: false });
  h.props().onPay();
  h.payment.resolve(bundle);
  await setImmediate();
  assert.ok(h.read()!.pages[0].resources.paywallsByPostId.post.paid);
  assert.notEqual(h.render().stage, 'recovery');
  h.canonical.resolve(new Response(null, { status: 503 }));
  await setImmediate();
  assert.ok(h.read()!.pages[0].resources.paywallsByPostId.post.paid);
  assert.notEqual(h.render().stage, 'recovery');
  assert.equal(h.props().error, undefined);
});

test('verification service failure returns to checkout with a distinct retryable message', async (t) => {
  const h = harness(t);
  h.props().onPay();
  h.payment.reject(
    new PaywallPaymentRejectedError('Unavailable', 'facilitator_unavailable', 503),
  );
  await setImmediate();
  assert.equal(h.render().stage, 'options');
  assert.equal(h.props().error, 'serviceUnavailable');
  assert.equal(h.calls.reload, 0);
});

test('a competing reservation returns to checkout with the availability message', async (t) => {
  const h = harness(t, {
    lockedPaywall: { ...locked, limitedSaleEnabled: true, maxSupply: 2 },
  });
  h.props().onPay();
  h.payment.reject(
    new PaywallPaymentRejectedError('Unavailable', 'PAYWALL_RESERVED', 409),
  );
  await setImmediate();
  assert.equal(h.render().stage, 'options');
  assert.equal(h.props().error, inventoryReservedHint);
  assert.equal(h.props().optionId, 'asset');
  assert.equal(h.calls.reload, 0);
});
