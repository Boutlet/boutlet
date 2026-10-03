import assert from 'node:assert/strict';
import test from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { Theme, ThemeProvider } from '~/hooks/use-theme';
import { UiLocaleProvider } from '~/lib/i18n';

import { ThreadsPostEmbed } from './threads-post-embed';

const url = 'https://www.threads.net/@threads/post/DWjTI0cgH5O?tracking=discarded';
function render(children: ReactNode, language = 'ko', theme = Theme.dark) {
  return renderToStaticMarkup(
    <ThemeProvider specifiedTheme={theme} themeAction="/api/theme">
      <UiLocaleProvider language={language}>{children}</UiLocaleProvider>
    </ThemeProvider>,
  );
}

for (const [language, label, title] of [
  ['ko', 'Threads에서 보기', 'Threads 포스트'],
  ['en', 'View on Threads', 'Threads post'],
  ['ja', 'Threadsで見る', 'Threadsのポスト'],
]) {
  test(`SSR uses a localized, canonical source and Skeleton in ${language}`, () => {
    const html = render(<ThreadsPostEmbed url={url} />, language);
    assert.match(html, /data-threads-post-embed/);
    assert.match(html, /data-slot="skeleton"/);
    assert.match(html, /aria-busy="true"/);
    assert.match(html, /href="https:\/\/www.threads.com\/@threads\/post\/DWjTI0cgH5O"/);
    assert.ok(html.includes(label));
    assert.ok(html.includes(`aria-label="${title}"`));
    assert.doesNotMatch(html, /<iframe|<script|tracking=|<blockquote/);
    assert.ok(html.indexOf('data-threads-widget-target') < html.indexOf('<figcaption>'));
  });
}

test('preview reserves responsive space and retains the source outside its inert widget area', () => {
  const html = render(<ThreadsPostEmbed url={url} preview={{ onExpand() {} }} />);
  assert.match(html, /data-threads-preview=""/);
  assert.match(html, /--threads-preview-height:400px/);
  assert.match(html, /t:\[--threads-preview-height:480px\]/);
  assert.match(
    html,
    /height:min\(var\(--threads-reserved-height, var\(--threads-preview-height\)\), var\(--threads-preview-height\)\)/,
  );
  assert.match(html, /aria-hidden="true" inert=""/);
  assert.ok(html.indexOf('<figcaption>') > html.indexOf('data-slot="skeleton"'));
  assert.doesNotMatch(html, /<button/);
});

test('full widget does not use the preview cap and explicit caps only change reservation', () => {
  const full = render(<ThreadsPostEmbed url={url} />);
  assert.doesNotMatch(full, /data-threads-preview/);
  assert.match(
    full,
    /height:var\(--threads-reserved-height, var\(--threads-preview-height\)\)/,
  );
  const compact = render(<ThreadsPostEmbed url={url} preview={{ maxHeight: 320 }} />);
  assert.match(compact, /--threads-preview-height:320px/);
  const invalid = render(<ThreadsPostEmbed url={url} preview={{ maxHeight: NaN }} />);
  assert.doesNotMatch(invalid, /NaN/);
});

test('source link can move above or be hidden without wrapping an interactive iframe in a link', () => {
  const above = render(<ThreadsPostEmbed url={url} sourceLinkPosition="above" />);
  assert.ok(above.indexOf('</figcaption>') < above.indexOf('data-threads-widget-target'));
  const hidden = render(<ThreadsPostEmbed url={url} sourceLinkPosition="hidden" />);
  assert.match(hidden, /data-threads-widget-target/);
  assert.doesNotMatch(hidden, /<figcaption|<a /);
});

test('invalid or credential-bearing URLs never create an SDK target', () => {
  for (const value of [
    'https://evil.test/@threads/post/abc',
    'https://www.threads.com/@threads',
    'https://evil@www.threads.com/@threads/post/abc',
    'javascript:alert(1)',
  ]) {
    const html = render(<ThreadsPostEmbed url={value} />);
    assert.doesNotMatch(html, /data-threads-widget-target|<iframe|<script|<a /);
  }
});
