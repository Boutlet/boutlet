import assert from 'node:assert/strict';
import test from 'node:test';

import {
  assertPaywallEditorSession,
  paywallCapabilitiesQueryKey,
  paywallEditorSessionKey,
} from './paywall-editor-session';

const scope = {
  viewerId: 'author',
  generation: 3,
};

test('payment capability identity isolates account sessions', () => {
  const current = { generation: 3, session: { viewerId: 'author' } };
  assert.doesNotThrow(() =>
    assertPaywallEditorSession(scope, paywallEditorSessionKey(scope), current),
  );
  assert.deepEqual(paywallCapabilitiesQueryKey(scope), [
    'paywall-capabilities',
    'author',
    3,
  ]);
  for (const changes of [{ viewerId: 'other' }, { generation: 4 }]) {
    const replacement = { ...scope, ...changes };
    assert.notEqual(paywallEditorSessionKey(scope), paywallEditorSessionKey(replacement));
    assert.throws(
      () =>
        assertPaywallEditorSession(scope, paywallEditorSessionKey(replacement), current),
      { name: 'AbortError' },
    );
  }
});

test('expired authentication and missing author identity never authorize a paywall settings mutation', () => {
  for (const actual of [
    { generation: 4, session: { viewerId: 'author' } },
    { generation: 3, session: { viewerId: 'other' } },
    { generation: 3, session: { viewerId: null } },
  ])
    assert.throws(
      () => assertPaywallEditorSession(scope, paywallEditorSessionKey(scope), actual),
      { name: 'AbortError' },
    );
  const unknown = { ...scope, viewerId: '' };
  assert.throws(
    () =>
      assertPaywallEditorSession(unknown, paywallEditorSessionKey(unknown), {
        generation: 3,
        session: { viewerId: 'author' },
      }),
    { name: 'AbortError' },
  );
});
