import assert from 'node:assert/strict';
import { it } from 'node:test';

import { isChannelWritable } from './channel-posting-policy';

it('requires active membership for the channel write shortcut, including public posting', () => {
  for (const policy of [
    'EVERYONE',
    'MEMBERS_ONLY',
    'OWNER_ONLY',
    'ADMINS_ONLY',
    'MODERATORS_ONLY',
    'CREATORS_ONLY',
  ]) {
    assert.equal(isChannelWritable(policy, null), false);
    for (const status of ['PENDING', 'INVITED', 'LEFT', 'BANNED', 'REJECTED'])
      assert.equal(isChannelWritable(policy, { role: 'OWNER', status }), false);
  }
});

it('matches the server role requirements without treating moderators as creators', () => {
  const roles = ['OWNER', 'ADMIN', 'MODERATOR', 'CREATOR', 'MEMBER'];
  const allowed: Record<string, string[]> = {
    EVERYONE: roles,
    MEMBERS_ONLY: roles,
    OWNER_ONLY: ['OWNER'],
    ADMINS_ONLY: ['OWNER', 'ADMIN'],
    MODERATORS_ONLY: ['OWNER', 'ADMIN', 'MODERATOR'],
    CREATORS_ONLY: ['OWNER', 'ADMIN', 'CREATOR'],
  };
  for (const [policy, permitted] of Object.entries(allowed))
    for (const role of roles)
      assert.equal(
        isChannelWritable(policy, { role, status: 'ACTIVE' }),
        permitted.includes(role),
        `${policy}: ${role}`,
      );
  assert.equal(isChannelWritable('unknown', { role: 'OWNER', status: 'ACTIVE' }), false);
});
