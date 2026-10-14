import assert from 'node:assert/strict';
import { it } from 'node:test';

import { isComposeChannelNavigation } from './compose-channel-location';
import { quoteComposePath } from './quote-compose';
it('keeps quoted sources separate while allowing destination changes in the same editor', () => {
  assert.equal(quoteComposePath('source'), '/compose/quote?quotePostId=source');
  const current = {
    pathname: '/compose/quote',
    search: '?quotePostId=source&channelSlug=one',
    hash: '',
  };
  assert.equal(
    isComposeChannelNavigation(current, {
      ...current,
      search: '?quotePostId=source&channelSlug=two',
    }),
    true,
  );
  assert.equal(
    isComposeChannelNavigation(current, {
      ...current,
      search: '?quotePostId=source&channelSlug=',
    }),
    true,
  );
  assert.equal(
    isComposeChannelNavigation(current, {
      ...current,
      search: '?quotePostId=other&channelSlug=one',
    }),
    false,
  );
  assert.equal(
    isComposeChannelNavigation(current, { ...current, pathname: '/compose' }),
    false,
  );
  assert.equal(
    isComposeChannelNavigation(current, { ...current, pathname: '/compose/signal' }),
    false,
  );
});
