import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import type { ImageBlock } from '~/common/types/post-blocks-v1.types';
import { UiLocaleProvider } from '~/lib/i18n';

import type { RenderFile } from '../types/post-renderer.types';
import { PostImageBlock } from './post-image-block';

const block: ImageBlock = {
  id: 'image-block',
  type: 'image',
  fileId: 'file-id',
  alt: 'Original image',
  caption: [{ type: 'text', text: 'Image caption' }],
};
const hash = 'LEHV6nWB2yk8pyo0adR*.7kCMdnj';
const blockedFile: RenderFile = {
  id: 'file-id',
  mimeType: 'image/png',
  publicUrl: null,
  width: 800,
  height: 600,
  nsfwStatus: 'BLOCKED',
  blockedReason: 'NSFW',
  renderCache: {
    version: 1,
    nsfwStatus: 'BLOCKED',
    blockedReason: 'NSFW',
    original: { url: null, key: null, blurhash: hash },
  },
};
function render(file: RenderFile | undefined, language = 'ko') {
  return renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <PostImageBlock
        block={block}
        filesById={file ? { [file.id]: file } : {}}
        onImageFullscreen={() => {
          throw new Error('Blocked media cannot open');
        }}
      />
    </UiLocaleProvider>,
  );
}

it('renders the server BLOCKED contract as a BlurHash notice with dimensions and caption', () => {
  const html = render(blockedFile);
  assert.match(html, /data-post-image-blocked="nsfw"/);
  assert.match(html, /<canvas\b/);
  assert.match(html, /role="status"/);
  assert.match(html, /성인 콘텐츠로 분류되어 표시할 수 없습니다\./);
  assert.match(html, /aspect-ratio:800\/600/);
  assert.match(html, /Image caption/);
  assert.doesNotMatch(html, /<img\b|<button\b|<a\b|data-slot="lazy-image"|dialog-popup/);
});

it('shows the notice on the default background when BlurHash and dimensions are missing', () => {
  const html = render({ ...blockedFile, renderCache: null, width: null, height: null });
  assert.match(html, /성인 콘텐츠로 분류되어 표시할 수 없습니다/);
  assert.match(html, /min-h-24/);
  assert.doesNotMatch(html, /<canvas\b|<img\b|<button\b/);
});

it('never renders stale image URLs or enlarge controls when the current verdict is blocked', () => {
  const html = render({
    ...blockedFile,
    publicUrl: '/stale-public.png',
    renderCache: {
      original: { url: '/stale-original.png', blurhash: hash },
      imageVariants: { medium: { url: '/stale-medium.png' } },
    },
  });
  assert.match(html, /data-post-image-blocked="nsfw"/);
  assert.doesNotMatch(html, /stale-|<img\b|<button\b|<a\b/);
});

it('supports render-cache-only blocking after strict response schemas remove other metadata', () => {
  const html = render({
    ...blockedFile,
    nsfwStatus: undefined,
    blockedReason: undefined,
  });
  assert.match(html, /data-post-image-blocked="nsfw"/);
  assert.match(html, /<canvas\b/);
  assert.doesNotMatch(html, /<img\b/);
});

it('uses the UI language for the adult-content notice', () => {
  assert.match(
    render(blockedFile, 'en'),
    /This image cannot be displayed because it was classified as adult content\./,
  );
  assert.match(
    render(blockedFile, 'ja'),
    /成人向けコンテンツと判定されたため、表示できません。/,
  );
});

it('keeps ordinary missing-resource errors distinct from moderation', () => {
  const html = render(undefined);
  assert.match(html, /이미지를 불러올 수 없습니다/);
  assert.doesNotMatch(html, /data-post-image-blocked|성인 콘텐츠/);
});

it('renders images normally for every nonblocked verdict', () => {
  for (const nsfwStatus of ['PENDING', 'ALLOWED', 'REVIEW', 'FAILED', null] as const) {
    const html = render({
      ...blockedFile,
      publicUrl: '/allowed.png',
      nsfwStatus,
      blockedReason: null,
      renderCache: null,
    });
    assert.match(html, /<img\b/);
    assert.match(html, /src="\/allowed.png"/);
    assert.match(html, /<button\b/);
    assert.doesNotMatch(html, /data-post-image-blocked|성인 콘텐츠/);
  }
});
