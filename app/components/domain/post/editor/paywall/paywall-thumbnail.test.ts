import assert from 'node:assert/strict';
import test from 'node:test';

import { parsePaywallThumbnail } from './paywall-thumbnail';

test('restoring an absent or malformed legacy thumbnail never crashes settings or preview', () => {
  for (const raw of ['', 'null', '[]', '42', 'false', '{', '{"fileId":null,"url":13}']) {
    assert.deepEqual(parsePaywallThumbnail(raw), {});
  }
});
test('legacy public thumbnail file and refreshed URL can still be displayed', () => {
  assert.deepEqual(
    parsePaywallThumbnail(
      '{"fileId":"image-1","url":"https://example.test/image.png","width":100}',
    ),
    {
      fileId: 'image-1',
      url: 'https://example.test/image.png',
    },
  );
});
