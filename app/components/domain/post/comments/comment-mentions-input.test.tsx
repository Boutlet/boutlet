import assert from 'node:assert/strict';
import test from 'node:test';

import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { UiLocaleProvider } from '~/lib/i18n';
import { createUiTranslator } from '~/lib/i18n/translate';

import { CommentMentionsInput } from './comment-mentions-input';

test('website comment mentions keep the compact localized input and handle display', () => {
  for (const language of ['ko', 'en', 'ja']) {
    const ui = createUiTranslator(language);
    const html = renderToStaticMarkup(
      <UiLocaleProvider language={language}>
        <CommentMentionsInput
          value="Hi @{alice}"
          onChange={() => {}}
          onSubmit={() => {}}
          inputRef={createRef<HTMLTextAreaElement>()}
        />
      </UiLocaleProvider>,
    );
    assert.match(html, /rows="1"/);
    assert.match(html, /min-height:32px/);
    assert.ok(html.includes(`aria-label="${ui('comments.commentText_7cf36')}"`));
    assert.ok(html.includes(`placeholder="${ui('comments.leaveAComment_4f195')}"`));
    assert.match(html, /<textarea[^>]*>Hi @alice<\/textarea>/);
    assert.doesNotMatch(html, /@\{alice\}/);
  }
});

test('larger comment forms preserve native field semantics and escaped text', () => {
  const html = renderToStaticMarkup(
    <CommentMentionsInput
      value="Hi @{bob} <script>"
      onChange={() => {}}
      inputRef={createRef<HTMLTextAreaElement>()}
      id="comment-input"
      name="content"
      placeholder="Write your reply"
      rows={5}
      aria-label="Reply"
      aria-describedby="comment-guidance"
      aria-invalid
      disabled
    />,
  );
  assert.match(html, /<textarea id="comment-input" name="content"/);
  assert.match(html, /rows="5"/);
  assert.match(html, /min-height:128px/);
  assert.match(html, /aria-label="Reply"/);
  assert.match(html, /aria-describedby="comment-guidance"/);
  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /disabled=""/);
  assert.match(html, /Hi @bob &lt;script&gt;<\/textarea>/);
  assert.doesNotMatch(html, /<script>/);
});
