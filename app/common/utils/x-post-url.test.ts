import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { buildXPostUrl, parseXPostUrl } from './x-post-url';

const id = '1843208300298123456';
for (const host of [
  'x.com',
  'www.x.com',
  'mobile.x.com',
  'twitter.com',
  'www.twitter.com',
  'mobile.twitter.com',
]) {
  test(`normalizes ${host} sharing URLs without losing ID precision`, () => {
    assert.deepEqual(
      parseXPostUrl(`http://${host}/Boutlet_io/status/${id}?s=20&t=tracking#fragment`),
      { url: `https://x.com/boutlet_io/status/${id}`, statusId: id },
    );
  });
}
test('supports ID destinations and photo/video links as the parent post', () => {
  for (const path of [
    `i/status/${id}`,
    `i/web/status/${id}`,
    `i/web/status/${id}/photo/1`,
    `Boutlet_io/status/${id}/video/2`,
  ]) {
    const result = parseXPostUrl(`https://x.com/${path}`);
    assert.equal(result?.statusId, id);
    assert.doesNotMatch(result?.url ?? '', /photo|video/);
  }
  assert.deepEqual(parseXPostUrl('twitter.com/jack/status/20/'), {
    url: 'https://x.com/jack/status/20',
    statusId: '20',
  });
  assert.equal(buildXPostUrl(id), `https://x.com/i/web/status/${id}`);
});
test('rejects unrelated links, deceptive hosts, credentials, malformed paths and IDs', () => {
  for (const value of [
    'https://x.com/boutlet',
    'https://x.com/search?q=boutlet',
    'https://x.com/i/spaces/abc',
    'https://t.co/abc',
    `https://x.com.evil.test/jack/status/${id}`,
    `https://evil.test/x.com/jack/status/${id}`,
    `https://user:password@x.com/jack/status/${id}`,
    `https://x.com:8443/jack/status/${id}`,
    `javascript:https://x.com/jack/status/${id}`,
    `https://x.com//jack/status/${id}`,
    `https://x.com/jack/status/${id}/other`,
    `https://x.com/jack/status/${id}/photo/0`,
    `https://x.com/jack/status/${id}/photo/1/extra`,
    'https://x.com/jack/status/0',
    'https://x.com/jack/status/020',
    'https://x.com/jack/status/184320830029812345600',
    'https://x.com/jack/status/abc',
    'https://x.com/jack/status/%32%30',
    'https://x.com/jack/status/20 extra',
    'https://x.com\\evil.test/jack/status/20',
  ])
    assert.equal(parseXPostUrl(value), null, value);
  for (const value of ['0', '020', 'abc', '20/other', '184320830029812345600'])
    assert.equal(buildXPostUrl(value), null);
});

test('WebApp and Server share the exact same X URL contract', () => {
  const client = readFileSync(new URL('./x-post-url.ts', import.meta.url), 'utf8');
  const server = readFileSync(
    new URL('../../../../server/src/common/utils/x-post-url.ts', import.meta.url),
    'utf8',
  );
  assert.equal(client, server);
});
