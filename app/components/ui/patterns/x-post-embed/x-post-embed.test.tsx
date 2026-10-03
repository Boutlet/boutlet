import assert from 'node:assert/strict';
import test from 'node:test';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { PostEmbedBlock } from '~/components/domain/post/renderer/components/post-embed-block';
import { PostLinkPreviewBlock } from '~/components/domain/post/renderer/components/post-link-preview-block';
import { Theme, ThemeProvider } from '~/hooks/use-theme';
import { UiLocaleProvider } from '~/lib/i18n';

import { XPostEmbed } from './x-post-embed';

const url = 'https://twitter.com/jack/status/20?s=20';
function render(children: ReactNode, language = 'ko') {
  return renderToStaticMarkup(
    <ThemeProvider specifiedTheme={Theme.light} themeAction="/api/theme">
      <UiLocaleProvider language={language}>{children}</UiLocaleProvider>
    </ThemeProvider>,
  );
}
for (const [language, label, title] of [
  ['ko', 'X에서 보기', 'X 포스트'],
  ['en', 'View on X', 'X post'],
  ['ja', 'Xで見る', 'Xのポスト'],
]) {
  test(`SSR uses a safe localized fallback and reserved height in ${language}`, () => {
    const html = render(<XPostEmbed url={url} />, language);
    assert.match(html, /data-x-post-embed/);
    assert.match(html, /data-no-post-open/);
    assert.match(html, /aria-busy="true"/);
    assert.match(html, /data-x-widget-viewport/);
    assert.match(html, /--x-preview-height:400px/);
    assert.match(html, /--x-reserved-height/);
    assert.match(html, /href="https:\/\/x.com\/jack\/status\/20"/);
    assert.ok(html.includes(label));
    assert.ok(html.includes(`aria-label="${title}"`));
    assert.doesNotMatch(html, /<iframe|<script|tracking|s=20/);
    assert.ok(html.indexOf('data-x-widget-target') < html.indexOf('<figcaption>'));
  });
}
test('source positions do not wrap the interactive widget in an anchor', () => {
  const above = render(<XPostEmbed url={url} sourceLinkPosition="above" />);
  assert.ok(above.indexOf('</figcaption>') < above.indexOf('data-x-widget-target'));
  const hidden = render(<XPostEmbed url={url} sourceLinkPosition="hidden" />);
  assert.match(hidden, /data-x-widget-target/);
  assert.doesNotMatch(hidden, /<figcaption|<a /);
});
test('legacy URL-only embeds, validated ID-only fallback and metadata-failed cards use X widget', () => {
  for (const block of [
    { id: 'old', type: 'embed' as const, provider: 'x' as const, url },
    { id: 'id', type: 'embed' as const, provider: 'x' as const, statusId: '20' },
  ])
    assert.match(render(<PostEmbedBlock block={block} />), /data-x-post-embed/);
  assert.match(
    render(
      <PostLinkPreviewBlock
        block={{ id: 'card', type: 'linkPreview', url, status: 'failed' }}
      />,
    ),
    /data-x-post-embed/,
  );
});
test('X embed never executes legacy HTML or overrides an invalid source with a cached ID', () => {
  const html = render(
    <PostEmbedBlock
      block={{
        id: 'unsafe',
        type: 'embed',
        provider: 'x',
        url: 'https://evil.test/',
        statusId: '20',
        html: '<script>alert(1)</script><iframe src="https://evil.test"></iframe>',
      }}
    />,
  );
  assert.doesNotMatch(html, /<script|<iframe|data-x-post-embed/);
  assert.match(html, /href="https:\/\/evil.test\/"/);
  const missing = render(
    <PostEmbedBlock
      block={{
        id: 'html-only',
        type: 'embed',
        provider: 'x',
        html: '<iframe src="https://evil.test"></iframe>',
      }}
    />,
  );
  assert.doesNotMatch(missing, /<iframe|data-x-post-embed/);
});

test('an explicitly empty X source is invalid rather than falling back to a cached ID', () => {
  const html = render(
    <PostEmbedBlock
      block={{ id: 'empty', type: 'embed', provider: 'x', url: '', statusId: '20' }}
    />,
  );
  assert.doesNotMatch(html, /data-x-post-embed|<iframe/);
});

test('collapsed feed previews reserve responsive space without hiding the source link', () => {
  const html = render(<XPostEmbed url={url} preview={{ onExpand: () => {} }} />);
  assert.match(html, /data-x-preview=""/);
  assert.match(html, /t:\[--x-preview-height:480px\]/);
  assert.match(html, /height:min\(var\(--x-reserved-height/);
  assert.match(html, /inert=""/);
  assert.ok(html.indexOf('data-x-widget-viewport') < html.indexOf('<figcaption>'));
  const full = render(<XPostEmbed url={url} />);
  assert.doesNotMatch(full, /data-x-preview=""/);
  assert.match(full, /height:var\(--x-reserved-height/);
});
test('explicit preview caps can be demonstrated in BUI without changing the SDK generation', () => {
  const html = render(<XPostEmbed url={url} preview={{ maxHeight: 360 }} />);
  assert.match(html, /--x-preview-height:360px/);
  assert.doesNotMatch(html, /data-x-truncated=""/);
});
