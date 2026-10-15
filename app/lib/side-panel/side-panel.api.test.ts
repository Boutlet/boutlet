import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ListScopeChangedError } from '~/lib/posts/home-posts.api';

import { fetchSidePanelData, readSidePanelData, sidePanelUrl } from './side-panel.api';

const scope = { viewerId: 'viewer', language: 'ko' };
const response = () => ({
  scope,
  context: 'default',
  season: null,
  source: null,
  parent: null,
  recruitments: null,
  signals: null,
  missions: null,
  connections: null,
  stories: null,
  authors: null,
  topics: [],
  channels: [],
});

test('sidebar requests encode asset symbols without introducing query parameters', () => {
  assert.equal(
    sidePanelUrl({ context: 'market', symbol: 'BTC&channelId=private' }),
    '/resources/side-panel?context=market&symbol=BTC%26channelId%3Dprivate',
  );
});
test('sidebar responses reject a different viewer or language before accepting private data', () => {
  assert.throws(
    () =>
      readSidePanelData({ ...response(), scope: { ...scope, viewerId: 'other' } }, scope),
    ListScopeChangedError,
  );
  assert.throws(
    () =>
      readSidePanelData({ ...response(), scope: { ...scope, language: 'ja' } }, scope),
    ListScopeChangedError,
  );
});
test('empty groups remain absent and malformed post bundles fail closed', () => {
  assert.deepEqual(readSidePanelData(response(), scope), response());
  const page = { items: [], nextCursor: null, fetchedAt: 123, resources: {} };
  assert.equal(
    readSidePanelData({ ...response(), recruitments: page }, scope).recruitments,
    null,
  );
  assert.throws(() =>
    readSidePanelData(
      { ...response(), recruitments: { ...page, items: [{ title: 'No id' }] } },
      scope,
    ),
  );
  assert.throws(() => readSidePanelData({ ...response(), topics: null }, scope));
});
test('transport sends scoped no-store credentials and rejects mismatched page context', async (t) => {
  let requested: RequestInit | undefined;
  t.mock.method(globalThis, 'fetch', async (_url: string, init?: RequestInit) => {
    requested = init;
    return Response.json(response());
  });
  await fetchSidePanelData(scope, { context: 'default' }, new AbortController().signal);
  assert.equal(requested?.cache, 'no-store');
  assert.equal(requested?.credentials, 'include');
  assert.equal(
    new Headers(requested?.headers).get('X-Boutlet-List-Scope'),
    JSON.stringify(scope),
  );
  await assert.rejects(
    fetchSidePanelData(scope, { context: 'market' }, new AbortController().signal),
    /context changed/,
  );
});
test('aborted sidebar loads never start a request', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(response()));
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    fetchSidePanelData(scope, { context: 'default' }, controller.signal),
  );
  assert.equal(fetch.mock.callCount(), 0);
});
