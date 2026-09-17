import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CURATED_CHANNELS, getCuratedChannelSlug } from './curated-channels';

describe('curated channel selection', () => {
  it('accepts configured slugs and defaults unknown query input consistently', () => {
    for (const channel of CURATED_CHANNELS)
      assert.equal(getCuratedChannelSlug(channel.slug), channel.slug);
    for (const input of [null, '', 'private-channel', '../settings', 'AI-FRONTIER'])
      assert.equal(getCuratedChannelSlug(input), 'why-trending');
  });
});
