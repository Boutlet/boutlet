import assert from 'node:assert/strict';
import test from 'node:test';

import { createMemoryRouter } from 'react-router';

import {
  type HeaderBackNavigation,
  reconcileHeaderBackNavigation,
} from './header-back-navigation';

function clickedBack(entryKey = 'post-entry'): HeaderBackNavigation {
  return {
    entryKey,
    pendingObserved: false,
    toolbar: {
      mode: 'visible',
      animate: false,
      anchorStyle: { height: 52 },
      toolbarStyle: { position: 'fixed', top: 0, left: 0, width: 390 },
    },
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test('keeps the clicked floating toolbar during the idle gap before POP starts', () => {
  const clicked = clickedBack();
  const currentGeometry = {
    mode: 'inline',
    animate: true,
    anchorStyle: undefined,
    toolbarStyle: undefined,
  };
  const pending = reconcileHeaderBackNavigation(clicked, clicked.entryKey, false);
  assert.equal(pending, clicked);
  assert.equal(pending?.pendingObserved, false);
  assert.equal(pending?.toolbar.mode, 'visible');
  assert.deepEqual(pending?.toolbar.anchorStyle, { height: 52 });
  assert.deepEqual(pending?.toolbar.toolbarStyle, {
    position: 'fixed',
    top: 0,
    left: 0,
    width: 390,
  });
  assert.notDeepEqual(pending?.toolbar, currentGeometry);
});

test('a deferred router POP preserves the old entry and clicked geometry until the destination commits', async (t) => {
  const loaderStarted = deferred<void>();
  const feedData = deferred<{ loaded: boolean }>();
  const router = createMemoryRouter(
    [
      {
        id: 'feed',
        path: '/ko',
        loader: () => {
          loaderStarted.resolve();
          return feedData.promise;
        },
      },
      { id: 'post', path: '/posts/:postId/:lang?', loader: () => null },
    ],
    {
      initialEntries: [
        { pathname: '/ko', key: 'feed-entry' },
        { pathname: '/posts/example/en', key: 'post-entry' },
      ],
      initialIndex: 1,
      hydrationData: { loaderData: { post: null } },
    },
  );
  t.after(() => {
    feedData.resolve({ loaded: true });
    router.dispose();
  });

  const clicked = clickedBack(router.state.location.key);
  let pending: HeaderBackNavigation | null = clicked;
  const unsubscribe = router.subscribe((state) => {
    pending = reconcileHeaderBackNavigation(
      pending,
      state.location.key,
      state.navigation.state !== 'idle',
    );
  });
  t.after(unsubscribe);

  pending = reconcileHeaderBackNavigation(pending, router.state.location.key, false);
  assert.equal(pending, clicked, 'initial idle must not cancel the clicked button');
  let finished = false;
  const completion = router.navigate(-1).then(() => {
    finished = true;
  });
  await loaderStarted.promise;

  assert.equal(router.state.navigation.state, 'loading');
  assert.equal(router.state.navigation.location?.key, 'feed-entry');
  assert.equal(router.state.location.key, 'post-entry');
  assert.equal(router.state.location.pathname, '/posts/example/en');
  assert.equal(finished, false, 'POP waits for the destination loader');
  assert.equal(pending?.pendingObserved, true);
  assert.equal(pending?.toolbar, clicked.toolbar);

  // Scroll/anchor cleanup can report a different toolbar before the route is ready.
  const changedGeometry = { mode: 'hidden', toolbarStyle: { top: -52 } };
  pending = reconcileHeaderBackNavigation(pending, router.state.location.key, true);
  assert.equal(pending?.toolbar.mode, 'visible');
  assert.notDeepEqual(pending?.toolbar, changedGeometry);
  assert.deepEqual(pending?.toolbar.toolbarStyle, clicked.toolbar.toolbarStyle);

  feedData.resolve({ loaded: true });
  await completion;
  assert.equal(finished, true);
  assert.equal(router.state.navigation.state, 'idle');
  assert.equal(router.state.location.key, 'feed-entry');
  assert.equal(router.state.location.pathname, '/ko');
  assert.equal(pending, null, 'the committed destination releases the old slot');
});

test('POP to the same URL still releases the slot when its history entry key changes', async (t) => {
  const router = createMemoryRouter(
    [{ id: 'post', path: '/posts/:postId/:lang?', loader: () => null }],
    {
      initialEntries: [
        { pathname: '/posts/example/en', key: 'earlier-entry' },
        { pathname: '/posts/example/en', key: 'later-entry' },
      ],
      initialIndex: 1,
      hydrationData: { loaderData: { post: null } },
    },
  );
  t.after(() => router.dispose());
  const originalPath = router.state.location.pathname;
  const pending = clickedBack(router.state.location.key);
  await router.navigate(-1);
  assert.equal(router.state.location.pathname, originalPath);
  assert.equal(router.state.location.key, 'earlier-entry');
  assert.equal(
    reconcileHeaderBackNavigation(pending, router.state.location.key, false),
    null,
  );
});

test('only an observed pending phase followed by same-entry idle cancels the slot', () => {
  const clicked = clickedBack();
  assert.equal(reconcileHeaderBackNavigation(clicked, clicked.entryKey, false), clicked);
  const loading = reconcileHeaderBackNavigation(clicked, clicked.entryKey, true);
  assert.notEqual(loading, clicked);
  assert.equal(loading?.pendingObserved, true);
  assert.equal(loading?.toolbar, clicked.toolbar);
  assert.equal(clicked.pendingObserved, false, 'the click snapshot is not mutated');
  assert.equal(
    reconcileHeaderBackNavigation(loading, clicked.entryKey, false),
    null,
    'a canceled navigation restores current header behavior',
  );
});

test('an old click cannot resurrect when POP later returns to the original historical key', () => {
  const clicked = clickedBack('historical-post-entry');
  const released = reconcileHeaderBackNavigation(clicked, 'feed-entry', false);
  assert.equal(released, null);
  assert.equal(
    reconcileHeaderBackNavigation(released, 'historical-post-entry', false),
    null,
  );
});

test('unchanged navigation state retains identity and an empty state stays empty', () => {
  const clicked = clickedBack();
  const loading = reconcileHeaderBackNavigation(clicked, clicked.entryKey, true);
  assert.equal(reconcileHeaderBackNavigation(loading, clicked.entryKey, true), loading);
  assert.equal(reconcileHeaderBackNavigation(clicked, clicked.entryKey, false), clicked);
  assert.equal(reconcileHeaderBackNavigation(null, 'post-entry', false), null);
  assert.equal(reconcileHeaderBackNavigation(null, 'post-entry', true), null);
});
