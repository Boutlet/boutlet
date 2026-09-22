import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { PostBookmarkButton } from './post-bookmark-button';

it('renders an existing bookmark filled without playing the initial pop', () => {
  const html = renderToStaticMarkup(
    <PostBookmarkButton bookmarked count={3} language="ko" />,
  );
  assert.match(html, /aria-label="북마크"/);
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /title="북마크 취소"/);
  assert.match(html, /class="[^"]*is-filled[^"]*"/);
  assert.match(html, /style="animation:none"/);
  assert.match(html, /motion-reduce:animate-none!/);
});

it('keeps the zero count mounted but hidden and preserves an unfilled bookmark', () => {
  const html = renderToStaticMarkup(
    <PostBookmarkButton bookmarked={false} count={0} language="en" />,
  );
  assert.match(html, /aria-pressed="false"/);
  assert.match(html, /aria-description="0개"/);
  assert.match(html, /title="북마크 저장"/);
  assert.doesNotMatch(html, /is-filled/);
  assert.match(html, /data-slot="animated-count"[^>]*class="[^"]*\bhidden\b/);
});

it('formats a count for the viewer and connects the visible error to the button', () => {
  const html = renderToStaticMarkup(
    <PostBookmarkButton
      bookmarked={false}
      count={41_000}
      language="ko"
      error="북마크를 저장하지 못했어요. 다시 시도해주세요."
    />,
  );
  assert.match(html, />4\.1만</);
  assert.match(html, /aria-description="41,000개"/);
  const descriptionId = html.match(/aria-describedby="([^"]+)"/)?.[1];
  assert.ok(descriptionId);
  assert.ok(html.includes(`id="${descriptionId}" role="alert"`));
  assert.ok(html.includes('북마크를 저장하지 못했어요. 다시 시도해주세요.'));
});
