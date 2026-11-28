import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { UiLocaleProvider } from '~/lib/i18n';

import { postMenuPermissions, type PostMenuTarget } from './post-more-context';
import { PostMoreMenu } from './post-more-menu';
import { type PostMoreActions, PostMoreProvider } from './post-more-provider';

const post: PostMenuTarget = {
  id: 'post-1',
  authorId: 'alice',
  title: '앨리스의 포스트',
  author: { displayName: '앨리스', handle: 'alice' },
};

test('authors can manage their posts without reporting or blocking themselves', () => {
  assert.deepEqual(postMenuPermissions(post, { id: 'alice' }), {
    manage: true,
    report: false,
    block: false,
  });
});

test('another viewer can report and block, but cannot manage the post', () => {
  assert.deepEqual(postMenuPermissions(post, { id: 'bob' }), {
    manage: false,
    report: true,
    block: true,
  });
});

test('anonymous viewers retain report and block entry points without management access', () => {
  assert.deepEqual(postMenuPermissions(post, null), {
    manage: false,
    report: true,
    block: true,
  });
});

test('posts without an author identity remain reportable but cannot offer author blocking', () => {
  for (const viewer of [null, { id: 'bob' }]) {
    assert.deepEqual(postMenuPermissions({ ...post, authorId: '' }, viewer), {
      manage: false,
      report: true,
      block: false,
    });
  }
});

test('the standalone menu server-renders an accessible closed button', () => {
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="ko">
      <PostMoreMenu post={post} />
    </UiLocaleProvider>,
  );
  const trigger = html.match(/<button\b[^>]*>/)?.[0];
  assert.ok(trigger);
  assert.match(trigger, /type="button"/);
  assert.match(trigger, /aria-label="포스트 더 보기"/);
  assert.match(trigger, /aria-haspopup="menu"/);
  assert.match(trigger, /aria-expanded="false"/);
  assert.doesNotMatch(html, /role="menu"/);
});

test('initial provider rendering preserves page content without opening dialogs or invoking actions', () => {
  const unexpectedAction = () => {
    throw new Error('Server rendering must not invoke post actions');
  };
  const actions: PostMoreActions = {
    remove: unexpectedAction,
    report: unexpectedAction,
    block: unexpectedAction,
  };
  for (const viewer of [null, { id: 'alice' }, { id: 'bob' }]) {
    const html = renderToStaticMarkup(
      <UiLocaleProvider language="ko">
        <PostMoreProvider viewer={viewer} actions={actions} onEdit={unexpectedAction}>
          <p>포스트 본문</p>
          <PostMoreMenu post={post} />
        </PostMoreProvider>
      </UiLocaleProvider>,
    );
    assert.match(html, /포스트 본문/);
    assert.match(html, /aria-label="포스트 더 보기"/);
    assert.doesNotMatch(html, /role="(?:alertdialog|dialog|menu)"/);
  }
});
