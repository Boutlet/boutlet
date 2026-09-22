import assert from 'node:assert/strict';
import { test } from 'node:test';

import { assertPostEditorMediaSession } from './post-editor-media-session';

test('a remounted editor can upload after same-account login before list session reinitializes', () => {
  assert.doesNotThrow(() =>
    assertPostEditorMediaSession(
      { generation: 2 },
      { generation: 2, viewerId: 'alice' },
      'alice',
    ),
  );
});

test('an old editor cannot begin or complete an upload after an auth reset', () => {
  assert.throws(
    () =>
      assertPostEditorMediaSession(
        { generation: 2 },
        { generation: 1, viewerId: 'alice' },
        'alice',
      ),
    /로그인 정보/,
  );
});

test('explicit account mismatches reject uploads even within the same generation', () => {
  assert.throws(
    () =>
      assertPostEditorMediaSession(
        { generation: 2, session: { viewerId: 'bob' } },
        { generation: 2, viewerId: 'alice' },
        'alice',
      ),
    /로그인 정보/,
  );
  assert.throws(
    () =>
      assertPostEditorMediaSession(
        { generation: 2 },
        { generation: 2, viewerId: 'alice' },
        'bob',
      ),
    /로그인 정보/,
  );
  assert.throws(
    () =>
      assertPostEditorMediaSession(
        { generation: 2, session: { viewerId: null } },
        { generation: 2, viewerId: 'alice' },
        'alice',
      ),
    /로그인 정보/,
  );
});
