import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ImageCarouselItem } from '~/common/types/post-blocks-v1.types';

import {
  EDITOR_IMAGE_CAROUSEL_LIMIT,
  groupEditorMediaFiles,
  moveCarouselItem,
  parseCarouselItems,
  serializeCarouselItems,
} from './image-carousel-editor-utils';

const image = (name: string) => new File(['image'], name, { type: 'image/png' });
const video = () => new File(['video'], 'video.mp4', { type: 'video/mp4' });

test('groups consecutive images, preserving the order of mixed media and single images', () => {
  const files = [
    image('1.png'),
    image('2.png'),
    video(),
    image('3.png'),
    video(),
    image('4.png'),
    image('5.png'),
  ];
  const groups = groupEditorMediaFiles(files);
  assert.deepEqual(
    groups.map((group) => group.type),
    ['imageCarousel', 'video', 'image', 'video', 'imageCarousel'],
  );
  assert.deepEqual(
    groups.flatMap((group) => group.files),
    files,
  );
});

test('validates every file before any insertion and bounds each carousel at the shared limit', () => {
  assert.throws(() =>
    groupEditorMediaFiles([
      image('good.png'),
      new File(['bad'], 'document.pdf', { type: 'application/pdf' }),
    ]),
  );
  const groups = groupEditorMediaFiles(
    Array.from({ length: EDITOR_IMAGE_CAROUSEL_LIMIT + 1 }, (_, i) => image(`${i}.png`)),
  );
  assert.deepEqual(
    groups.map((group) => group.files.length),
    [20, 1],
  );
});

test('serializes canonical references and preserves captions without storing resource URLs or upload state', () => {
  const input = [
    {
      id: 'photo',
      fileId: 'file',
      alt: 'photo',
      caption: [{ type: 'text', text: 'Caption', marks: { bold: true } }],
      url: 'https://signed.test/secret',
      previewUrl: 'blob:private',
      status: 'uploading',
    },
  ] as unknown as ImageCarouselItem[];
  const json = serializeCarouselItems(input);
  assert.doesNotMatch(json, /secret|blob:|uploading/);
  assert.deepEqual(parseCarouselItems(json), [
    { id: 'photo', fileId: 'file', alt: 'photo', caption: input[0].caption },
  ]);
});

test('rejects corrupt props, duplicate item ids, malformed captions and over-limit input', () => {
  for (const value of [
    'invalid',
    '{}',
    '[{"id":"same","fileId":"file"},{"id":"same","fileId":"another"}]',
    '[{"id":"photo","fileId":null}]',
    '[{"id":"photo","fileId":"file","caption":"bad"}]',
  ])
    assert.throws(() => parseCarouselItems(value));
  assert.throws(() =>
    parseCarouselItems(
      JSON.stringify(
        Array.from({ length: 21 }, (_, i) => ({ id: `${i}`, fileId: 'file' })),
      ),
    ),
  );
});

test('reordering uses item identities and leaves file ids and captions intact', () => {
  const items: ImageCarouselItem[] = [
    { id: 'one', fileId: 'same-file', caption: [{ type: 'text', text: 'First' }] },
    { id: 'two', fileId: 'same-file' },
    { id: 'three', fileId: 'other-file' },
  ];
  assert.deepEqual(
    moveCarouselItem(items, 'three', -1).map((item) => item.id),
    ['one', 'three', 'two'],
  );
  assert.equal(moveCarouselItem(items, 'one', -1), items);
  assert.equal(moveCarouselItem(items, 'missing', 1), items);
  assert.deepEqual(
    items.map((item) => item.id),
    ['one', 'two', 'three'],
  );
});

test('caption validation rejects malformed nested nodes and overlong slide identities', () => {
  for (const caption of [
    [null],
    [{ type: 'text', text: 1 }],
    [{ type: 'link', href: 'https://example.test', children: [null] }],
    [{ type: 'mention', handle: 123 }],
    [{ type: 'text', text: 'x', marks: { bold: 'yes' } }],
  ]) {
    assert.throws(() =>
      parseCarouselItems(JSON.stringify([{ id: 'photo', fileId: 'file', caption }])),
    );
  }
  assert.throws(() =>
    parseCarouselItems(JSON.stringify([{ id: 'x'.repeat(65), fileId: 'file' }])),
  );
  assert.deepEqual(
    parseCarouselItems(
      JSON.stringify([
        {
          id: 'photo',
          fileId: 'file',
          caption: [
            {
              type: 'link',
              href: 'https://example.test',
              children: [{ type: 'text', text: 'Title', marks: { bold: true } }],
            },
            { type: 'br' },
            { type: 'mention', handle: 'jin' },
          ],
        },
      ]),
    )[0].caption?.length,
    3,
  );
});
