import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveOutletLocaleRoute } from './outlet-route';

test('neutral Outlet URLs use the UI preference without redirecting', () => {
  for (const language of ['en', 'ja', 'ko']) {
    for (const page of ['/outlet', '/outlet/library']) {
      assert.deepEqual(resolveOutletLocaleRoute(`${page}?q=hello#cards`, language), {
        locale: language,
        canonicalPath: page,
      });
    }
  }
  assert.equal(resolveOutletLocaleRoute('/outlet', 'fr')?.locale, 'en');
});

test('retired language aliases redirect once to the neutral URL without overriding preferences', () => {
  for (const alias of ['en', 'ja', 'ko']) {
    assert.deepEqual(resolveOutletLocaleRoute(`/${alias}/outlet?q=hello#cards`, 'ko'), {
      locale: 'ko',
      canonicalPath: '/outlet',
      redirect: { path: '/outlet?q=hello#cards', status: 308 },
    });
  }
  assert.deepEqual(resolveOutletLocaleRoute('/KO/OUTLET/LIBRARY/?cursor=next', 'en'), {
    locale: 'en',
    canonicalPath: '/outlet/library',
    redirect: { path: '/outlet/library?cursor=next', status: 308 },
  });
  assert.deepEqual(resolveOutletLocaleRoute('/OUTLET/'), {
    locale: 'en',
    canonicalPath: '/outlet',
    redirect: { path: '/outlet', status: 308 },
  });
  for (const path of ['/fr/outlet', '/outlet/extra', '/ko/outlet/library/extra'])
    assert.equal(resolveOutletLocaleRoute(path), null);
});
