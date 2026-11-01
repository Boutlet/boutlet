import assert from 'node:assert/strict';
import test from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { PostEmbedBlock } from '~/components/domain/post/renderer/components/post-embed-block';
import { PostLinkPreviewBlock } from '~/components/domain/post/renderer/components/post-link-preview-block';
import { UiLocaleProvider } from '~/lib/i18n';

import { admittedIframeComponent } from '../iframe-embed/iframe-render.fixture';
import { YouTubeEmbed } from './youtube-embed';

const { YouTubeEmbed: AdmittedYouTubeEmbed } = admittedIframeComponent<
  typeof import('./youtube-embed')
>(new URL('./youtube-embed.tsx', import.meta.url));

const url = 'https://youtu.be/M7lc1UVf-VE?t=90';

test('connection warm-up receives only the validated, localized iframe destination', () => {
  const calls: { lazy?: boolean; src?: string }[] = [];
  const { YouTubeEmbed: ProbedYouTubeEmbed } = admittedIframeComponent<
    typeof import('./youtube-embed')
  >(new URL('./youtube-embed.tsx', import.meta.url), 'loading', (options) =>
    calls.push(options),
  );
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="ja">
      <ProbedYouTubeEmbed url={url} lazy={false} />
    </UiLocaleProvider>,
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].lazy, false);
  const iframeSrc = html.match(/<iframe[^>]+src="([^"]+)"/)?.[1].replaceAll('&amp;', '&');
  assert.equal(calls[0].src, iframeSrc);
  const destination = new URL(calls[0].src!);
  assert.equal(destination.origin, 'https://www.youtube-nocookie.com');
  assert.equal(destination.pathname, '/embed/M7lc1UVf-VE');
  assert.equal(destination.searchParams.get('hl'), 'ja');
  assert.equal(destination.searchParams.get('start'), '90');
  assert.equal(destination.searchParams.get('autoplay'), '0');
  renderToStaticMarkup(
    <ProbedYouTubeEmbed url="https://evil.test/watch?v=M7lc1UVf-VE" />,
  );
  assert.equal(calls.length, 1, 'an invalid source must never reach connection warm-up');
});

for (const [language, label, title] of [
  ['ko', 'YouTube에서 보기', 'YouTube 영상'],
  ['en', 'Watch on YouTube', 'YouTube video'],
  ['ja', 'YouTubeで見る', 'YouTube動画'],
]) {
  test(`SSR reserves a YouTube player and source without fetching an iframe in ${language}`, () => {
    const markup = renderToStaticMarkup(
      <UiLocaleProvider language={language}>
        <YouTubeEmbed url={url} />
      </UiLocaleProvider>,
    );
    assert.match(markup, /data-slot="skeleton"/);
    assert.match(markup, /aspect-video/);
    assert.doesNotMatch(markup, /<iframe|<script/);
    assert.ok(markup.includes(`aria-label="${title}"`));
    assert.ok(markup.includes(label));
  });
  test(`an admitted YouTube player eagerly loads only its official non-autoplay URL in ${language}`, () => {
    const markup = renderToStaticMarkup(
      <UiLocaleProvider language={language}>
        <AdmittedYouTubeEmbed url={url} />
      </UiLocaleProvider>,
    );
    assert.match(markup, /src="https:\/\/www.youtube-nocookie.com\/embed\/M7lc1UVf-VE/);
    assert.match(markup, /start=90/);
    assert.match(markup, /autoplay=0/);
    assert.match(markup, /loading="eager"/);
    assert.match(markup, /referrerPolicy="strict-origin-when-cross-origin"/i);
    assert.ok(markup.includes(`title="${title}"`));
    assert.ok(markup.indexOf('</iframe>') < markup.indexOf('<figcaption>'));
  });
}
test('eager editor mode also waits for hydration instead of losing an SSR iframe load event', () => {
  const markup = renderToStaticMarkup(<YouTubeEmbed url={url} lazy={false} />);
  assert.match(markup, /data-slot="skeleton"/);
  assert.match(markup, /<a /);
  assert.doesNotMatch(markup, /<iframe|<script/);
});
test('supports source link above, below and hidden without wrapping the player in a link', () => {
  const above = renderToStaticMarkup(
    <AdmittedYouTubeEmbed url={url} sourceLinkPosition="above" />,
  );
  assert.ok(above.indexOf('</figcaption>') < above.indexOf('<iframe'));
  const hidden = renderToStaticMarkup(
    <AdmittedYouTubeEmbed url={url} sourceLinkPosition="hidden" />,
  );
  assert.doesNotMatch(hidden, /<figcaption|<a /);
  assert.match(hidden, /<iframe/);
});
test('invalid URLs cannot render a player, even when legacy YouTube HTML is supplied', () => {
  const markup = renderToStaticMarkup(
    <PostEmbedBlock
      block={{
        id: 'bad',
        type: 'embed',
        provider: 'youtube',
        url: 'https://evil.test/watch?v=M7lc1UVf-VE',
        html: '<iframe src="https://evil.test"></iframe>',
      }}
    />,
  );
  assert.doesNotMatch(markup, /<iframe/);
  assert.match(markup, /href="https:\/\/evil.test/);
});
test('renders URL-only legacy embeds, ID fallback embeds and existing YouTube preview cards', () => {
  const legacy = renderToStaticMarkup(
    <PostEmbedBlock block={{ id: 'legacy', type: 'embed', provider: 'youtube', url }} />,
  );
  const fallback = renderToStaticMarkup(
    <PostEmbedBlock
      block={{
        id: 'fallback',
        type: 'embed',
        provider: 'youtube',
        videoId: 'M7lc1UVf-VE',
        startSeconds: 90,
      }}
    />,
  );
  const preview = renderToStaticMarkup(
    <PostLinkPreviewBlock
      block={{ id: 'preview', type: 'linkPreview', url, title: 'Video title' }}
    />,
  );
  for (const markup of [legacy, fallback, preview]) {
    assert.match(markup, /data-youtube-embed/);
    assert.match(markup, /M7lc1UVf-VE/);
    assert.doesNotMatch(markup, /<iframe/);
  }
  assert.match(preview, /aria-label="Video title"/);
});
