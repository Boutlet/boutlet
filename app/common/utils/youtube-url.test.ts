import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  buildYouTubeEmbedUrl,
  buildYouTubeWatchUrl,
  parseYouTubeUrl,
} from './youtube-url';

const id = 'M7lc1UVf-VE';
for (const input of [
  `https://youtube.com/watch?v=${id}`,
  `https://www.youtube.com/watch?v=${id}&list=playlist`,
  `https://m.youtube.com/watch?v=${id}`,
  `https://music.youtube.com/watch?v=${id}`,
  `https://youtu.be/${id}?si=shared`,
  `www.youtube.com/shorts/${id}`,
  `https://youtube.com/live/${id}`,
  `https://www.youtube-nocookie.com/embed/${id}`,
]) {
  test(`recognizes a supported video: ${input}`, () => {
    assert.equal(parseYouTubeUrl(input)?.videoId, id);
  });
}
for (const input of [
  `https://youtube.com.evil.test/watch?v=${id}`,
  `https://evil.youtube.com/watch?v=${id}`,
  `https://youtube.com@evil.test/watch?v=${id}`,
  `https://user@youtube.com/watch?v=${id}`,
  `https://youtube.com:8080/watch?v=${id}`,
  `https://youtube.com/channel/${id}`,
  `https://youtube.com/playlist?list=${id}`,
  `https://youtube.com/redirect?v=${id}`,
  `https://youtu.be/${id}/extra`,
  `https://youtube.com/watch?v=${id.slice(1)}`,
  `https://youtube.com/embed/${id}%2Fextra`,
  `javascript:alert(1)`,
  `https://youtube.com/watch?v=${id} text`,
  `https://youtube.com\\@evil.test/watch?v=${id}`,
]) {
  test(`rejects non-video or deceptive URL: ${input}`, () => {
    assert.equal(parseYouTubeUrl(input), undefined);
  });
}
test('preserves the original destination but forwards only validated player parameters', () => {
  const video = parseYouTubeUrl(
    `http://youtu.be/${id}?t=1m30s&autoplay=1&redirect=https://evil.test`,
  )!;
  assert.match(video.url, /^https:/);
  assert.equal(video.startSeconds, 90);
  const player = new URL(buildYouTubeEmbedUrl(video, 'en-US'));
  assert.equal(player.hostname, 'www.youtube-nocookie.com');
  assert.equal(player.pathname, `/embed/${id}`);
  assert.equal(player.searchParams.get('autoplay'), '0');
  assert.equal(player.searchParams.get('start'), '90');
  assert.equal(player.searchParams.get('hl'), 'en');
  assert.equal(player.searchParams.get('playsinline'), '1');
  assert.equal(player.searchParams.has('redirect'), false);
});
test('parses timestamps and ignores invalid or unbounded timestamps', () => {
  for (const [suffix, seconds] of [
    ['?t=90', 90],
    ['?t=1h2m3s', 3723],
    ['?start=20&t=90', 20],
    ['#t=1m30s', 90],
  ] as const) {
    assert.equal(
      parseYouTubeUrl(`https://youtu.be/${id}${suffix}`)?.startSeconds,
      seconds,
    );
  }
  for (const suffix of ['?t=-1', '?start=1.5', '?t=999999999999999999999', '?t=0']) {
    assert.equal(
      parseYouTubeUrl(`https://youtu.be/${id}${suffix}`)?.startSeconds,
      undefined,
    );
  }
  assert.equal(
    buildYouTubeWatchUrl(id, 90),
    `https://www.youtube.com/watch?v=${id}&t=90`,
  );
  assert.equal(buildYouTubeWatchUrl('../bad', 90), undefined);
  assert.equal(buildYouTubeWatchUrl(id, -1), undefined);
});
test('Server and WebApp use the exact same URL normalization contract', () => {
  const client = readFileSync(new URL('./youtube-url.ts', import.meta.url), 'utf8');
  const server = readFileSync(
    new URL('../../../../server/src/common/utils/youtube-url.ts', import.meta.url),
    'utf8',
  );
  assert.equal(client, server);
});
