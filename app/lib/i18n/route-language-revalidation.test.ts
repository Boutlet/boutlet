import assert from 'node:assert/strict';
import test from 'node:test';

import { shouldRevalidateRouteLanguage } from './route-language-revalidation';

test('root revalidates when document language changes within the same route module', () => {
  assert.equal(
    shouldRevalidateRouteLanguage(
      new URL('https://boutlet.test/docs/ko/overview'),
      new URL('https://boutlet.test/docs/ja/overview'),
      false,
    ),
    true,
  );
  assert.equal(
    shouldRevalidateRouteLanguage(
      new URL('https://boutlet.test/docs/ko/overview'),
      new URL('https://boutlet.test/docs/ko/search?q=post'),
      false,
    ),
    false,
  );
});

const url = (path: string) => new URL(path, 'https://www.boutlet.io');

test('root revalidates language navigation even when static route prefixes have no params', () => {
  for (const [current, next] of [
    ['/en/explore', '/ko/explore'],
    ['/ja', '/'],
    ['/terms/ja', '/terms/ko'],
  ]) {
    assert.equal(shouldRevalidateRouteLanguage(url(current), url(next), false), true);
  }
});

test('post content-language navigation honors the existing root revalidation policy', () => {
  assert.equal(
    shouldRevalidateRouteLanguage(url('/posts/id/en'), url('/posts/id/ko'), false),
    false,
  );
  assert.equal(
    shouldRevalidateRouteLanguage(url('/posts/id/en'), url('/posts/id/ko'), true),
    true,
  );
});

test('same language navigation honors the existing router revalidation policy', () => {
  assert.equal(
    shouldRevalidateRouteLanguage(url('/ko/explore'), url('/ko/markets'), false),
    false,
  );
  assert.equal(
    shouldRevalidateRouteLanguage(url('/en/explore'), url('/en/explore?q=btc'), true),
    true,
  );
  assert.equal(
    shouldRevalidateRouteLanguage(url('/@alice'), url('/compose'), false),
    false,
  );
});

test('entering a localized home saves its preference even if the feed is cached', () => {
  for (const [current, next] of [
    ['/en/explore', '/en'],
    ['/ja/markets', '/ja/'],
    ['/ko/channels/crypto', '/ko?sort=latest'],
  ]) {
    assert.equal(shouldRevalidateRouteLanguage(url(current), url(next), false), true);
  }
});

test('same-home settings changes can skip revalidation before neutral navigation', () => {
  assert.equal(shouldRevalidateRouteLanguage(url('/ko'), url('/ko'), false), false);
  assert.equal(
    shouldRevalidateRouteLanguage(url('/en'), url('/en?sort=latest'), false),
    false,
  );
  assert.equal(shouldRevalidateRouteLanguage(url('/ja'), url('/ja'), true), true);
  assert.equal(
    shouldRevalidateRouteLanguage(url('/'), url('/?sort=latest'), false),
    false,
  );
});
