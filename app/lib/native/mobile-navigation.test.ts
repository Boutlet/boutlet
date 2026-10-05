import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isMobileTab,
  mobileTabFromEvent,
  pathForMobileTab,
  tabForPathname,
} from './mobile-navigation';

test('accepts only the four tabs the native app injects', () => {
  for (const tab of ['home', 'channels', 'notifications', 'profile']) {
    assert.equal(isMobileTab(tab), true);
  }
  assert.equal(isMobileTab('settings'), false);
  assert.equal(isMobileTab(null), false);
});

test('reads a tab only from the native select event', () => {
  assert.equal(
    mobileTabFromEvent(
      new CustomEvent('boutlet:select-mobile-tab', { detail: { tab: 'channels' } }),
    ),
    'channels',
  );
  assert.equal(
    mobileTabFromEvent(
      new CustomEvent('boutlet:select-mobile-tab', { detail: { tab: 'nope' } }),
    ),
    null,
  );
  assert.equal(mobileTabFromEvent(new Event('boutlet:request-mobile-bar')), null);
});

test('maps routes onto the bottom tabs and leaves unrelated routes unassigned', () => {
  assert.equal(tabForPathname('/', null), 'home');
  assert.equal(tabForPathname('/channels', null), 'channels');
  assert.equal(tabForPathname('/channels/btc/', null), 'channels');
  assert.equal(tabForPathname('/notifications', null), 'notifications');
  assert.equal(tabForPathname('/@alice', '/@alice'), 'profile');
  assert.equal(tabForPathname('/@alice/block-users', '/@alice'), 'profile');
  assert.equal(tabForPathname('/explore', '/@alice'), null);
  assert.equal(tabForPathname('/posts/1', null), null);
  assert.equal(tabForPathname('/@someone', '/@alice'), null);
});

test('turns a web-action into a path, or null when login is required', () => {
  const user = { handle: 'alice' };
  assert.equal(pathForMobileTab('home', null), '/');
  assert.equal(pathForMobileTab('channels', null), '/channels');
  assert.equal(pathForMobileTab('notifications', null), null);
  assert.equal(pathForMobileTab('notifications', user), '/notifications');
  assert.equal(pathForMobileTab('profile', null), null);
  assert.equal(pathForMobileTab('profile', user), '/@alice');
  assert.equal(pathForMobileTab('profile', { handle: '@alice' }), '/@alice');
});

test('localized home and channel pages map to the same native tabs', () => {
  assert.equal(tabForPathname('/en', null), 'home');
  assert.equal(tabForPathname('/ja/', null), 'home');
  assert.equal(tabForPathname('/ko/channels/btc', null), 'channels');
  assert.equal(tabForPathname('/en/explore', null), null);
  assert.equal(pathForMobileTab('home', null, 'ko'), '/ko');
  assert.equal(pathForMobileTab('channels', null, 'ja'), '/ja/channels');
  assert.equal(pathForMobileTab('profile', { handle: 'alice' }, 'ko'), '/@alice');
});
