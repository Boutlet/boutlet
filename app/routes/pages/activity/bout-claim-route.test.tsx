import assert from 'node:assert/strict';
import { test } from 'node:test';

import { matchRoutes, type RouteObject } from 'react-router';

import { BOUT_CLAIM_PATH } from '~/lib/rewards/bout-claim';
import config from '~/routes';

function routes(entries: typeof config): RouteObject[] {
  return entries.map(
    ({ id, file, path, index, children }) =>
      ({
        id: id ?? file,
        path,
        index,
        ...(children && { children: routes(children as typeof config) }),
      }) as RouteObject,
  );
}
test('dedicated Claim page resolves in app shell without becoming a profile route', () => {
  const matches = matchRoutes(routes(config), BOUT_CLAIM_PATH);
  assert.equal(matches?.at(-1)?.route.id, 'routes/pages/activity/bout-claim.tsx');
  assert.ok(matches?.some(({ route }) => route.id === 'routes/layouts/default.tsx'));
  assert.ok(matches?.every(({ route }) => !route.id?.includes('user-profile')));
  assert.equal(
    matchRoutes(routes(config), '/activity')?.at(-1)?.route.id,
    'routes/pages/activity/activity.tsx',
  );
});
