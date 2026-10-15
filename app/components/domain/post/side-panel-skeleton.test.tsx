import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { UiLocaleProvider } from '~/lib/i18n';

import { SidePanelSectionSkeleton, SidePanelSkeleton } from './side-panel-skeleton';

function renderSection(props: Parameters<typeof SidePanelSectionSkeleton>[0]) {
  return renderToStaticMarkup(
    <UiLocaleProvider language="ko">
      <SidePanelSectionSkeleton {...props} />
    </UiLocaleProvider>,
  );
}

const placeholders = (html: string) => (html.match(/data-slot="skeleton"/g) ?? []).length;

test('post previews default to two small rows and cap the real result limit', () => {
  const defaultPreview = renderSection({ kind: 'posts' });
  const fullResultLimit = renderSection({ kind: 'posts', count: 5 });
  assert.equal(fullResultLimit, defaultPreview);
  assert.equal(placeholders(defaultPreview), 7, 'one heading and two three-line rows');
  assert.match(defaultPreview, /h-3 w-4\/5/);
  assert.match(defaultPreview, /h-3 w-3\/5/);
  assert.match(defaultPreview, /h-2 w-20/);
  assert.doesNotMatch(defaultPreview, /h-4|h-5|space-y-5/);
});

test('recruitment, author and channel previews never repeat a full result page', () => {
  for (const [kind, perRow] of [
    ['recruitments', 5],
    ['authors', 6],
    ['channels', 3],
  ] as const) {
    assert.equal(placeholders(renderSection({ kind, count: 1 })), 1 + perRow);
    assert.equal(placeholders(renderSection({ kind, count: 10 })), 1 + perRow * 2);
    assert.doesNotMatch(renderSection({ kind }), /py-5|h-6|size-9/);
  }
});

test('topic previews honor a smaller count and show at most three compact chips', () => {
  assert.equal(placeholders(renderSection({ kind: 'topics', count: 1 })), 2);
  const preview = renderSection({ kind: 'topics', count: 6 });
  assert.equal(placeholders(preview), 4);
  assert.equal((preview.match(/h-7/g) ?? []).length, 3);
  assert.doesNotMatch(preview, /h-8|w-32/);
});

test('section titles remain readable with an accessible loading status', () => {
  const html = renderSection({ kind: 'posts', title: '관련 포스트', count: 1 });
  assert.match(html, /role="status" aria-busy="true"/);
  assert.match(html, /class="sr-only"/);
  assert.match(html, /<h2[^>]*>관련 포스트<\/h2>/);
  assert.equal(placeholders(html), 3, 'the real title does not get a placeholder');
  assert.match(html, /aria-hidden="true"/);
});

test('a complete panel keeps the loaded content top offset but not its full row count', () => {
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="ko">
      <SidePanelSkeleton
        sections={[
          { kind: 'recruitments', count: 1 },
          { kind: 'posts', count: 2 },
        ]}
      />
    </UiLocaleProvider>,
  );
  assert.match(html, /space-y-10 pt-12/);
  assert.equal((html.match(/role="status"/g) ?? []).length, 1);
  assert.equal(placeholders(html), 13);
});
