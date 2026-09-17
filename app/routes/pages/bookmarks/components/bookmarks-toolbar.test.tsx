import assert from 'node:assert/strict';
import { it } from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';

import { BOOKMARK_POSTS_FILTER, postListKey } from '~/lib/posts/post-list';

import { BookmarksToolbar } from './bookmarks-toolbar';

it('renders the full bookmark total, zero and a loading state without borrowing another viewer count', () => {
  const client = new QueryClient();
  const scope = { viewerId: 'viewer', language: 'ko' };
  const render = (viewerId = scope.viewerId) =>
    renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <BookmarksToolbar
          scope={{ ...scope, viewerId }}
          layout="masonry"
          onLayoutChange={() => {}}
        />
      </QueryClientProvider>,
    );
  try {
    for (const totalCount of [1234, 0]) {
      client.setQueryData(postListKey(scope, BOOKMARK_POSTS_FILTER), {
        pages: [{ items: [], nextCursor: null, resources: {}, fetchedAt: 0, totalCount }],
        pageParams: [null],
      });
      const html = render();
      assert.match(html, /북마크/);
      assert.ok(html.includes(`${totalCount.toLocaleString('ko')}개`));
      assert.match(html, /data-feed-toolbar="inline"/);
      assert.match(html, /Masonry 피드/);
    }
    assert.match(render('another-viewer'), /개수 불러오는 중/);
    assert.ok(!render('another-viewer').includes('0개'));
  } finally {
    client.clear();
  }
});
