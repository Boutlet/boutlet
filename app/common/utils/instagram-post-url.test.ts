import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { buildInstagramPostUrl, parseInstagramPostUrl } from './instagram-post-url';

const shortcode = 'DWkAb_012-x';

describe('Instagram post URL contract', () => {
  for (const host of ['instagram.com', 'www.instagram.com']) {
    for (const [path, kind] of [
      ['p', 'post'],
      ['reel', 'reel'],
    ] as const) {
      it(`normalizes ${host} ${kind} URLs without tracking`, () => {
        const canonical = `https://www.instagram.com/${path}/${shortcode}/`;
        assert.deepEqual(
          parseInstagramPostUrl(
            `http://${host}/${path}/${shortcode}/?igsh=tracking#shared`,
          ),
          {
            url: canonical,
            shortcode,
            kind,
          },
        );
        assert.equal(
          parseInstagramPostUrl(`${host}/${path}/${shortcode}`)?.url,
          canonical,
        );
      });
    }
  }
  it('preserves shortcode case and accepts normal surrounding whitespace', () => {
    assert.equal(
      parseInstagramPostUrl(`  https://instagram.com/p/${shortcode}  `)?.shortcode,
      shortcode,
    );
    assert.equal(
      buildInstagramPostUrl(shortcode),
      `https://www.instagram.com/p/${shortcode}/`,
    );
    assert.equal(
      buildInstagramPostUrl(shortcode, 'reel'),
      `https://www.instagram.com/reel/${shortcode}/`,
    );
    assert.equal(
      parseInstagramPostUrl(`https://instagram.com/p/${'A'.repeat(64)}`)?.shortcode
        .length,
      64,
    );
  });
  it('rejects unsupported content, deceptive hosts, credentials, ports, normalized paths and malformed IDs', () => {
    for (const value of [
      'https://instagram.com/boutlet',
      `https://instagram.com/stories/boutlet/${shortcode}`,
      `https://instagram.com/tv/${shortcode}`,
      `https://instagram.com/share/${shortcode}`,
      `https://instagram.com/p/${shortcode}/comments`,
      `https://instagram.com/p/${shortcode}//`,
      `https://instagram.com//p/${shortcode}`,
      `https://instagram.com/extra/../p/${shortcode}`,
      `https://instagram.com/%2e/p/${shortcode}`,
      `https://instagram.com/p/%44WkAb_012-x`,
      'https://instagram.com/p/',
      `https://instagram.com/p/${'A'.repeat(65)}`,
      `https://instagram.com.evil.test/p/${shortcode}`,
      `https://evil.test/instagram.com/p/${shortcode}`,
      `https://user@instagram.com/p/${shortcode}`,
      `https://user:pass@instagram.com/p/${shortcode}`,
      `https://instagram.com:443/p/${shortcode}`,
      `http://instagram.com:80/p/${shortcode}`,
      `https://instagram.com:8443/p/${shortcode}`,
      `ftp://instagram.com/p/${shortcode}`,
      `javascript:https://instagram.com/p/${shortcode}`,
      `https://instagram.com\\evil.test/p/${shortcode}`,
      `<blockquote>https://instagram.com/p/${shortcode}</blockquote>`,
      `https://instagram.com/p/${shortcode} extra`,
      '',
    ])
      assert.equal(parseInstagramPostUrl(value), null, value);
    for (const value of ['', ' ', 'a/b', '%20', '<script>', 'A'.repeat(65)])
      assert.equal(buildInstagramPostUrl(value), null, value);
    assert.equal(buildInstagramPostUrl(shortcode, 'story' as any), null);
    assert.equal(parseInstagramPostUrl(null as any), null);
  });
});

it('WebApp and Server share the exact same Instagram URL contract', () => {
  assert.equal(
    readFileSync(new URL('./instagram-post-url.ts', import.meta.url), 'utf8'),
    readFileSync(
      new URL(
        '../../../../server/src/common/utils/instagram-post-url.ts',
        import.meta.url,
      ),
      'utf8',
    ),
  );
});
