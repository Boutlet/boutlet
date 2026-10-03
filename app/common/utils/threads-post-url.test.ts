import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import {
  buildThreadsPostUrl,
  parseThreadsPostUrl,
  parseThreadsShareUrl,
} from './threads-post-url';

const shortcode = 'DaBC_-012xyz';
const canonical = `https://www.threads.com/@boutlet.io/post/${shortcode}`;

describe('Threads post URL contract', () => {
  for (const host of [
    'threads.com',
    'www.threads.com',
    'threads.net',
    'www.threads.net',
  ]) {
    it(`normalizes ${host}, lowercase handles, tracking and trailing slash`, () => {
      assert.deepEqual(
        parseThreadsPostUrl(`http://${host}/@Boutlet.IO/post/${shortcode}/?xmt=A#shared`),
        { url: canonical, shortcode },
      );
      assert.deepEqual(parseThreadsPostUrl(`${host}/t/${shortcode}`), {
        url: `https://www.threads.com/t/${shortcode}`,
        shortcode,
      });
    });
  }
  it('preserves case-sensitive shortcodes, including 64-character IDs', () => {
    assert.equal(
      buildThreadsPostUrl(shortcode),
      `https://www.threads.com/t/${shortcode}`,
    );
    assert.equal(
      parseThreadsPostUrl(`https://threads.com/t/${'a'.repeat(64)}`)?.shortcode,
      'a'.repeat(64),
    );
    assert.equal(parseThreadsPostUrl(`  ${canonical}  `)?.url, canonical);
  });
  it('rejects profiles, deceptive hosts, credentials, explicit ports and unsupported paths', () => {
    for (const input of [
      'https://threads.com/@boutlet',
      'https://threads.com/search?q=test',
      `https://threads.com.evil.test/@boutlet/post/${shortcode}`,
      `https://evil.test/threads.com/t/${shortcode}`,
      `https://user:password@threads.com/t/${shortcode}`,
      `https://user@threads.net/t/${shortcode}`,
      `https://threads.com:443/t/${shortcode}`,
      `http://threads.com:80/t/${shortcode}`,
      `https://threads.com:8443/t/${shortcode}`,
      `https://threads.com//t/${shortcode}`,
      `https://threads.com/extra/../t/${shortcode}`,
      `https://threads.com/%2e/t/${shortcode}`,
      `https://threads.com/@boutlet/post/${shortcode}/replies`,
      `https://threads.com/t/${shortcode}/extra`,
      'https://threads.com/t/',
      'https://threads.com/t/%44aBC',
      `https://threads.com/t/${'a'.repeat(65)}`,
      `https://threads.com/@${'a'.repeat(31)}/post/${shortcode}`,
      `https://threads.com/@author%20name/post/${shortcode}`,
      `https://threads.com/t/${shortcode} extra`,
      `https://threads.com\\evil.test/t/${shortcode}`,
      `ftp://threads.com/t/${shortcode}`,
      `javascript:https://threads.com/t/${shortcode}`,
      `<blockquote>${canonical}</blockquote>`,
    ])
      assert.equal(parseThreadsPostUrl(input), null, input);
    for (const input of ['', ' ', 'a/b', '%20', '<script>', 'a'.repeat(65)]) {
      assert.equal(buildThreadsPostUrl(input), null, input);
    }
  });
});

it('WebApp and Server share the exact same Threads URL contract', () => {
  const client = readFileSync(new URL('./threads-post-url.ts', import.meta.url), 'utf8');
  const server = readFileSync(
    new URL('../../../../server/src/common/utils/threads-post-url.ts', import.meta.url),
    'utf8',
  );
  assert.equal(client, server);
});

describe('Threads share URL contract', () => {
  it('keeps share tokens separate from post shortcodes across old/new domains', () => {
    for (const host of [
      'threads.com',
      'www.threads.com',
      'threads.net',
      'www.threads.net',
    ]) {
      const url = `http://${host}/share/QLje76jNi/?xmt=tracking#share`;
      assert.deepEqual(parseThreadsShareUrl(url), {
        url: 'https://www.threads.com/share/QLje76jNi/',
        token: 'QLje76jNi',
      });
      assert.equal(parseThreadsPostUrl(url), null);
    }
  });

  it('accepts a copied link without trailing slash or protocol and preserves token case', () => {
    assert.equal(
      parseThreadsShareUrl('www.threads.com/share/QLje76jNi')?.token,
      'QLje76jNi',
    );
  });

  it('rejects unsupported destinations and authored path normalization', () => {
    for (const url of [
      'https://threads.com.evil.example/share/QLje76jNi/',
      'https://user@threads.com/share/QLje76jNi/',
      'https://threads.com:443/share/QLje76jNi/',
      'https://threads.com/share/',
      'https://threads.com/share/token/extra',
      'https://threads.com/a/../share/token',
      'https://threads.com/%2e/share/token',
      'https://threads.com/@author/post/shortcode',
      'javascript:alert(1)',
      'https://threads.com/share/token extra',
      'https://threads.com/share/%51Lje76jNi',
    ])
      assert.equal(parseThreadsShareUrl(url), null, url);
  });
});
