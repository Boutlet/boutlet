import assert from 'node:assert/strict';
import test from 'node:test';

import { workspaceWorkDuration } from './delivery';

const completed = {
  status: 'PUBLISHED',
  firstDispatchedAt: '2026-11-25T14:54:00+09:00',
  publishedAt: '2026-11-25T07:56:03Z',
} as const;

test('work duration uses the first dispatch and publication down to the second', () => {
  assert.equal(workspaceWorkDuration(completed, 'ko'), '2시간 2분 3초');
  assert.equal(
    workspaceWorkDuration(
      { ...completed, publishedAt: '2026-11-25T05:54:00.850Z' },
      'ko',
    ),
    '1초 미만',
  );
});

test('a work duration requires a completed workspace and a valid interval', () => {
  assert.equal(workspaceWorkDuration({ ...completed, status: 'WORKING' }, 'ko'), null);
  assert.equal(
    workspaceWorkDuration({ ...completed, firstDispatchedAt: null }, 'ko'),
    null,
  );
  for (const publishedAt of [null, 'invalid', '2026-11-25T05:53:59Z'])
    assert.equal(workspaceWorkDuration({ ...completed, publishedAt }, 'ko'), null);
});
