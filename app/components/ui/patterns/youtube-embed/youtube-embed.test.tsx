import assert from 'node:assert/strict';
import test from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { PostEmbedBlock } from '~/components/domain/post/renderer/components/post-embed-block';
import { PostLinkPreviewBlock } from '~/components/domain/post/renderer/components/post-link-preview-block';
import { UiLocaleProvider } from '~/lib/i18n';

import { YouTubeEmbed } from './youtube-embed';

const url = 'https://youtu.be/M7lc1UVf-VE?t=90';
for (const [language, label, title] of [
  ['ko', 'YouTube에서 보기', 'YouTube 영상'],
  ['en', 'Watch on YouTube', 'YouTube video'],
  ['ja', 'YouTubeで見る', 'YouTube動画'],
]) {
  test(`renders an official, lazy player and accessible labels in ${language}`, () => {
    const markup = renderToStaticMarkup(
      <UiLocaleProvider language={language}>
        <YouTubeEmbed url={url} />
      </UiLocaleProvider>,
    );
    assert.match(markup, /src="https:\/\/www.youtube-nocookie.com\/embed\/M7lc1UVf-VE/);
    assert.match(markup, /start=90/);
    assert.match(markup, /autoplay=0/);
    assert.match(markup, /loading="lazy"/);
    assert.match(markup, /referrerPolicy="strict-origin-when-cross-origin"/i);
    assert.ok(markup.includes(`title="${title}"`));
    assert.ok(markup.includes(label));
    assert.ok(markup.indexOf('</iframe>') < markup.indexOf('<figcaption>'));
  });
}
test('supports source link above, below and hidden without wrapping the player in a link', () => {
  const above = renderToStaticMarkup(
    <YouTubeEmbed url={url} sourceLinkPosition="above" />,
  );
  assert.ok(above.indexOf('</figcaption>') < above.indexOf('<iframe'));
  const hidden = renderToStaticMarkup(
    <YouTubeEmbed url={url} sourceLinkPosition="hidden" />,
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
    assert.match(markup, /<iframe/);
    assert.match(markup, /start=90/);
  }
  assert.match(preview, /title="Video title"/);
});
