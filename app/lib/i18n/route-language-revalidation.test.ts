import assert from 'node:assert/strict';
import test from 'node:test';

import { shouldRevalidateRouteLanguage } from './route-language-revalidation';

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
