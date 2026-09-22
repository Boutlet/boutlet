import assert from 'node:assert/strict';
import test from 'node:test';

import { isBoutletAppUserAgent } from './boutlet-app';

test('recognizes the app webview user agent and ignores a normal browser', () => {
  assert.equal(
    isBoutletAppUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) BoutletApp/1.0',
    ),
    true,
  );
  assert.equal(isBoutletAppUserAgent('Mozilla/5.0'), false);
  assert.equal(isBoutletAppUserAgent(null), false);
  assert.equal(isBoutletAppUserAgent(undefined), false);
});
