import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import test from 'node:test';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToPipeableStream } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import { type CommentsPage, commentsRootKey } from '~/lib/posts/comments';

import { StreamedPostComments } from './streamed-post-comments';

const scope = { viewerId: null, language: 'ko', theme: 'dark' } as const;
function render(
  client: QueryClient,
  page: Promise<CommentsPage>,
  viewerId: string | null = null,
) {
  return new Promise<string>((resolve, reject) => {
    let text = '';
    const output = new PassThrough();
    const timeout = setTimeout(() => renderer.abort(), 1500);
    output.on('data', (chunk) => {
      text += chunk.toString();
    });
    output.on('end', () => {
      clearTimeout(timeout);
      resolve(text);
    });
    output.on('error', reject);
    const renderer = renderToPipeableStream(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <StreamedPostComments scope={{ ...scope, viewerId }} postId="post" page={page}>
            {(initial) => (
              <output>{initial ? (initial.cursor ?? 'empty') : 'REST recovery'}</output>
            )}
          </StreamedPostComments>
        </QueryClientProvider>
      </MemoryRouter>,
      {
        onShellReady() {
          renderer.pipe(output);
        },
        onShellError: reject,
        onError() {},
      },
    );
  });
}
test('streamed comments resolve into SSR content without a client effect', async () => {
  const client = new QueryClient();
  const html = await render(client, Promise.resolve({ items: [], cursor: 'resolved' }));
  assert.match(html, /resolved/);
  client.clear();
});
test('cached comments win over a pending return-navigation promise', async () => {
  const client = new QueryClient();
  client.setQueryData(commentsRootKey(scope, 'post'), { items: [], cursor: 'cached' });
  const html = await render(client, new Promise(() => {}));
  assert.match(html, /cached/);
  assert.doesNotMatch(html, /댓글을 불러오고/);
  client.clear();
});
test('failed initial stream renders the REST recovery path, not an endless skeleton', async () => {
  const client = new QueryClient();
  const html = await render(client, Promise.reject(new Error('timeout')));
  assert.match(html, /REST recovery/);
  client.clear();
});
test('another viewer cannot reuse the previous viewer initial page', async () => {
  const client = new QueryClient();
  client.setQueryData(commentsRootKey({ viewerId: 'alice' }, 'post'), {
    items: [],
    cursor: 'private-alice',
  });
  const html = await render(client, Promise.resolve({ items: [], cursor: 'public' }));
  assert.match(html, /public/);
  assert.doesNotMatch(html, /private-alice/);
  client.clear();
});
