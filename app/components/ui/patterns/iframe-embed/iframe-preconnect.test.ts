import assert from 'node:assert/strict';
import { test } from 'node:test';

import { preconnectIframeSource } from './iframe-preconnect';

function fixture() {
  const links: {
    rel: string;
    href: string;
    setAttribute: (name: string, value: string) => void;
  }[] = [];
  let creates = 0;
  let rejectAppend = false;
  const document = {
    baseURI: 'https://www.boutlet.io/',
    location: { origin: 'https://www.boutlet.io' },
    head: {
      querySelectorAll: () =>
        links.filter((link) => link.rel.split(' ').includes('preconnect')),
      appendChild(link: (typeof links)[number]) {
        if (rejectAppend) throw new Error('hint rejected');
        links.push(link);
      },
    },
    createElement(tag: string) {
      assert.equal(tag, 'link', 'warming must never create an iframe or script');
      creates++;
      return { rel: '', href: '', setAttribute() {} };
    },
  };
  return {
    document: document as unknown as Document,
    links,
    get creates() {
      return creates;
    },
    set rejectAppend(value: boolean) {
      rejectAppend = value;
    },
  };
}

test('each supported iframe source warms only its HTTPS origin without document IDs or queries', () => {
  const f = fixture();
  for (const src of [
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXc?hl=ko&autoplay=0',
    'https://docs.google.com/document/d/private-document-id/preview',
    'https://calendar.google.com/calendar/embed?src=private%40example.com',
    'https://drive.google.com/file/d/private-file-id/preview?resourcekey=secret',
    'https://boutlet.notion.site/ebd/0123456789abcdef0123456789abcdef?v=private',
  ])
    preconnectIframeSource(src, f.document);
  assert.deepEqual(
    f.links.map((link) => link.href),
    [
      'https://www.youtube-nocookie.com',
      'https://docs.google.com',
      'https://calendar.google.com',
      'https://drive.google.com',
      'https://boutlet.notion.site',
    ],
  );
  assert.ok(f.links.every((link) => link.rel === 'preconnect'));
});

test('repeat widgets, retries and route returns share a single origin hint in their document', () => {
  const f = fixture();
  for (let i = 0; i < 30; i++) {
    preconnectIframeSource(
      `https://docs.google.com/document/d/doc-${i}/preview`,
      f.document,
    );
    preconnectIframeSource(
      `https://docs.google.com/spreadsheets/d/sheet-${i}/pubhtml`,
      f.document,
    );
  }
  assert.equal(f.creates, 1);
  assert.equal(f.links.length, 1);
  const existing = fixture();
  existing.links.push({
    rel: 'preconnect',
    href: 'https://docs.google.com/',
    setAttribute() {},
  });
  preconnectIframeSource(
    'https://docs.google.com/document/d/id/preview',
    existing.document,
  );
  assert.equal(existing.creates, 0);
});

test('unsupported sources and missing documents never add network hints', () => {
  const f = fixture();
  for (const src of [
    undefined,
    '',
    'not a URL',
    '//docs.google.com/path',
    'http://docs.google.com/document/d/id/preview',
    'https://user:password@docs.google.com/path',
    'https://docs.google.com:8443/path',
    'https://docs.google.com.evil.example/path',
    'https://evil.example/path',
    'javascript:alert(1)',
    'data:text/html,hello',
    'https://notion.site/path',
    'https://nested.bad.notion.site/path',
  ])
    preconnectIframeSource(src, f.document);
  preconnectIframeSource('https://docs.google.com/path');
  preconnectIframeSource('https://docs.google.com/path', {} as Document);
  assert.equal(f.creates, 0);
});

test('distinct Notion hosts cannot create unbounded hints, while a fresh document has its own budget', () => {
  const f = fixture();
  for (let i = 0; i < 100; i++)
    preconnectIframeSource(`https://site-${i}.notion.site/ebd/id`, f.document);
  assert.equal(f.links.length, 8);
  assert.equal(f.creates, 8);
  const next = fixture();
  preconnectIframeSource('https://site-99.notion.site/ebd/id', next.document);
  assert.equal(next.links.length, 1);
});

test('rejected hints do not fail viewer preparation and can be attempted later', () => {
  const f = fixture();
  f.rejectAppend = true;
  assert.doesNotThrow(() =>
    preconnectIframeSource('https://docs.google.com/path', f.document),
  );
  assert.equal(f.links.length, 0);
  f.rejectAppend = false;
  preconnectIframeSource('https://docs.google.com/path', f.document);
  assert.equal(f.links.length, 1);
  const sameOrigin = fixture();
  Object.assign(sameOrigin.document.location, { origin: 'https://docs.google.com' });
  preconnectIframeSource('https://docs.google.com/path', sameOrigin.document);
  assert.equal(sameOrigin.links.length, 0);
});
