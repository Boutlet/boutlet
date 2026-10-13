import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { SafePost } from '~/common/types/data.types';

import { isComposeChannelNavigation } from './compose-channel-location';
import { getSignalComposeTarget, signalComposePath } from './signal-compose';
it('entry targets retain the Mission within its Bout and cannot turn a Signal into a request', () => {
  const context = {
    role: 'MISSION',
    topic: { id: 'bout' },
    mission: { id: 'mission' },
  } as SafePost['boutContext'];
  const target = getSignalComposeTarget({ boutContext: context });
  assert.deepEqual(target, { boutId: 'bout', missionId: 'mission' });
  assert.equal(
    signalComposePath(target!),
    '/compose/signal?boutId=bout&missionId=mission',
  );
  assert.equal(
    getSignalComposeTarget({ boutContext: { ...context!, role: 'SIGNAL' } }),
    null,
  );
  assert.deepEqual(
    getSignalComposeTarget({ boutContext: { ...context!, role: 'BOUT' } }),
    { boutId: 'bout', missionId: null },
  );
});
it('destination changes preserve editor while target, kind and hash changes still block unsaved exits', () => {
  const current = {
    pathname: '/compose/signal',
    search: '?boutId=bout&missionId=mission&channelSlug=one',
    hash: '',
  };
  assert.equal(
    isComposeChannelNavigation(current, {
      ...current,
      search: '?boutId=bout&missionId=mission&channelSlug=two',
    }),
    true,
  );
  assert.equal(
    isComposeChannelNavigation(current, {
      ...current,
      search: '?boutId=bout&missionId=other',
    }),
    false,
  );
  assert.equal(
    isComposeChannelNavigation(current, { ...current, pathname: '/compose' }),
    false,
  );
  assert.equal(
    isComposeChannelNavigation(current, { ...current, hash: '#other' }),
    false,
  );
});
