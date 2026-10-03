import assert from 'node:assert/strict';
import test from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { Theme, ThemeProvider } from '~/hooks/use-theme';
import { UiLocaleProvider } from '~/lib/i18n';

import { InstagramPostEmbed } from './instagram-post-embed';

const url = 'https://instagram.com/p/fA9uwTtkSN?tracking=discarded';
function render(children: ReactNode, language = 'ko', theme = Theme.dark) {
  return renderToStaticMarkup(
    <ThemeProvider specifiedTheme={theme} themeAction="/api/theme">
      <UiLocaleProvider language={language}>{children}</UiLocaleProvider>
    </ThemeProvider>,
  );
}

for (const [language, label, title] of [
  ['ko', 'Instagram에서 보기', 'Instagram 게시물'],
  ['en', 'View on Instagram', 'Instagram post'],
  ['ja', 'Instagramで見る', 'Instagramの投稿'],
]) {
  test(`SSR uses a localized, canonical source and Skeleton in ${language}`, () => {
    const html = render(<InstagramPostEmbed url={url} />, language);
    assert.match(html, /data-instagram-post-embed/);
    assert.match(html, /data-slot="skeleton"/);
    assert.match(html, /aria-busy="true"/);
    assert.match(html, /href="https:\/\/www.instagram.com\/p\/fA9uwTtkSN\/"/);
    assert.ok(html.includes(label));
    assert.ok(html.includes(`aria-label="${title}"`));
    assert.doesNotMatch(html, /<iframe|<script|tracking=|<blockquote/);
    assert.ok(
      html.indexOf('data-instagram-widget-target') < html.indexOf('<figcaption>'),
    );
  });
}

test('preview reserves responsive space and retains the source outside its inert widget area', () => {
  const html = render(<InstagramPostEmbed url={url} preview={{ onExpand() {} }} />);
  assert.match(html, /data-instagram-preview=""/);
  assert.match(html, /--instagram-preview-height:400px/);
  assert.match(html, /t:\[--instagram-preview-height:480px\]/);
  assert.match(
    html,
    /height:min\(var\(--instagram-reserved-height, var\(--instagram-preview-height\)\), var\(--instagram-preview-height\)\)/,
  );
  assert.match(html, /aria-hidden="true" inert=""/);
  assert.ok(html.indexOf('<figcaption>') > html.indexOf('data-slot="skeleton"'));
  assert.doesNotMatch(html, /<button/);
});

test('full widget does not use the preview cap and explicit caps only change reservation', () => {
  const full = render(<InstagramPostEmbed url={url} />);
  assert.doesNotMatch(full, /data-instagram-preview/);
  assert.match(
    full,
    /height:var\(--instagram-reserved-height, var\(--instagram-preview-height\)\)/,
  );
  const compact = render(<InstagramPostEmbed url={url} preview={{ maxHeight: 320 }} />);
  assert.match(compact, /--instagram-preview-height:320px/);
  const invalid = render(<InstagramPostEmbed url={url} preview={{ maxHeight: NaN }} />);
  assert.doesNotMatch(invalid, /NaN/);
});

test('source link can move above or be hidden without wrapping an interactive iframe in a link', () => {
  const above = render(<InstagramPostEmbed url={url} sourceLinkPosition="above" />);
  assert.ok(
    above.indexOf('</figcaption>') < above.indexOf('data-instagram-widget-target'),
  );
  const hidden = render(<InstagramPostEmbed url={url} sourceLinkPosition="hidden" />);
  assert.match(hidden, /data-instagram-widget-target/);
  assert.doesNotMatch(hidden, /<figcaption|<a /);
});

test('invalid or credential-bearing URLs never create an SDK target', () => {
  for (const value of [
    'https://evil.test/p/abc/',
    'https://www.instagram.com/instagram/',
    'https://evil@www.instagram.com/p/abc/',
    'javascript:alert(1)',
  ]) {
    const html = render(<InstagramPostEmbed url={value} />);
    assert.doesNotMatch(html, /data-instagram-widget-target|<iframe|<script|<a /);
  }
});

test('official width bounds the native widget and its source link in the same figure', () => {
  const html = render(<InstagramPostEmbed url={url} />);
  assert.match(html, /max-w-\[658px\]/);
  assert.match(html, /data-no-post-open/);
  assert.match(html, /scheme-light/);
});

test('reels use the same widget and keep their canonical source URL', () => {
  const html = render(
    <InstagramPostEmbed url="https://www.instagram.com/reel/ABCdef12345/?igsh=tracking" />,
  );
  assert.match(html, /data-instagram-widget-target/);
  assert.match(html, /href="https:\/\/www.instagram.com\/reel\/ABCdef12345\/"/);
  assert.doesNotMatch(html, /igsh=/);
});
