import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { parseNotionResolvableUrl, parseNotionUrl } from './notion-url';

const ID = '997825927fd6473e89617ce0c329145c';
const UUID = '99782592-7fd6-473e-8961-7ce0c329145c';
const VIEW = 'aaaaaaaa111122223333bbbbbbbbbbbb';
const HOST = 'notiondevs.notion.site';
const PAGE_URL = `https://${HOST}/${ID}`;
describe('Official Notion published-page URL contract', () => {
  it('normalizes published IDs, titled paths and official ebd links to the same read-only widget', () => {
    for (const path of [
      ID,
      UUID.toUpperCase(),
      `Guide-${ID}`,
      `ebd/${ID}`,
      `ebd/${UUID}`,
    ]) {
      const parsed = parseNotionUrl(`https://${HOST}/${path}/?pvs=4#heading`);
      assert.deepEqual(parsed, {
        url: PAGE_URL,
        embedUrl: `https://${HOST}/ebd/${ID}`,
        documentId: ID,
      });
      assert.deepEqual(parseNotionUrl(parsed!.embedUrl), parsed);
    }
    assert.equal(parseNotionUrl(`${HOST}/${ID}`)?.url, PAGE_URL);
  });
  it('supports raw and percent-encoded Korean/Japanese titles with a strict page identity', () => {
    for (const title of ['한글제목', '日本語のページ'])
      for (const encoded of [title, encodeURIComponent(title)]) {
        assert.equal(parseNotionUrl(`https://${HOST}/${encoded}-${ID}`)?.url, PAGE_URL);
        assert.equal(
          parseNotionResolvableUrl(`https://www.notion.so/${encoded}-${ID}`)?.documentId,
          ID,
        );
      }
  });
  it('preserves a validated database view selector, while removing tracking and arbitrary embed options', () => {
    const parsed = parseNotionUrl(`${PAGE_URL}?showTitle=false&v=${VIEW}&pvs=4`)!;
    assert.equal(parsed.url, `${PAGE_URL}?v=${VIEW}`);
    assert.equal(parsed.embedUrl, `https://${HOST}/ebd/${ID}?v=${VIEW}`);
    assert.equal(parsed.viewId, VIEW);
    for (const query of ['v=', 'v=wrong', `v=${VIEW}&v=${ID}`])
      assert.equal(parseNotionUrl(`${PAGE_URL}?${query}`), null);
  });
  it('distinguishes aliases needing public evidence from direct published identities', () => {
    for (const value of [
      `https://www.notion.so/Guide-${ID}?pvs=4`,
      `https://notion.so/${UUID}`,
    ]) {
      assert.equal(parseNotionUrl(value), null);
      assert.equal(parseNotionResolvableUrl(value)?.documentId, ID);
    }
    assert.deepEqual(parseNotionResolvableUrl(`https://${HOST}/guide`), {
      url: `https://${HOST}/guide`,
    });
    assert.deepEqual(parseNotionResolvableUrl(`https://${HOST}`), {
      url: `https://${HOST}/`,
    });
    assert.equal(parseNotionResolvableUrl(PAGE_URL), null);
  });
  it('rejects custom domains, credentials, ports, hostile paths and decoded separators/control characters', () => {
    for (const value of [
      PAGE_URL.replace(HOST, 'notion.site'),
      PAGE_URL.replace(HOST, 'notion.site.evil.test'),
      PAGE_URL.replace(HOST, 'x.notiondevs.notion.site'),
      PAGE_URL.replace(HOST, 'example.com'),
      PAGE_URL.replace(HOST, `user@${HOST}`),
      PAGE_URL.replace(HOST, `${HOST}:443`),
      PAGE_URL.replace(HOST, `${HOST}:8443`),
      PAGE_URL.replace('https:', 'ftp:'),
      PAGE_URL + '/extra',
      PAGE_URL + '//',
      `https://${HOST}/../${ID}`,
      `https://${HOST}/%2e%2e/${ID}`,
      `https://${HOST}/ebd//${ID}`,
      `https://${HOST}/ebd/Guide-${ID}`,
      `<iframe src="${PAGE_URL}"></iframe>`,
      ...['bad%2Ftitle', 'bad%5Ctitle', 'bad%00title', 'bad%2Etitle', 'bad%ZZtitle'].map(
        (title) => `https://${HOST}/${title}-${ID}`,
      ),
    ]) {
      assert.equal(parseNotionUrl(value), null, value);
      assert.equal(parseNotionResolvableUrl(value), null, value);
    }
    for (const value of [
      'https://www.notion.so/login',
      'https://www.notion.so/help',
      'https://notion.so/api/search',
    ])
      assert.equal(parseNotionResolvableUrl(value), null);
  });
});

it('keeps WebApp and Server Notion URL contracts identical', () => {
  assert.equal(
    readFileSync(new URL('./notion-url.ts', import.meta.url), 'utf8'),
    readFileSync(
      new URL('../../../../server/src/common/utils/notion-url.ts', import.meta.url),
      'utf8',
    ),
  );
});
