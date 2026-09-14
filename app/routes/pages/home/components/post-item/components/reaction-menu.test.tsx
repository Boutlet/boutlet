import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { ReactionMenuBody } from './post-reaction-menu';
import { ReactionPicker } from './reaction-picker';

it('renders all 16 choices with multiple independent pressed states and one grid tab stop', () => {
  const html = renderToStaticMarkup(
    <ReactionPicker selected={['THANKS', 'INSIGHTFUL']} onToggle={() => {}} />,
  );
  assert.equal((html.match(/aria-pressed=/g) ?? []).length, 16);
  assert.equal((html.match(/aria-pressed="true"/g) ?? []).length, 2);
  assert.equal((html.match(/tabindex="0"/g) ?? []).length, 1);
  for (const label of [
    '멋져요',
    '감사해요',
    '유익해요',
    '생각해볼게요',
    '이해가 어려워요',
  ])
    assert.ok(html.includes(label));
});

it('shows exact summary counts and the same selected kind in the summary and picker', () => {
  const html = renderToStaticMarkup(
    <ReactionMenuBody
      language="ko"
      summary={{
        total: 1103,
        byKind: { LIKE: 1100, INSIGHTFUL: 3 },
        myKinds: ['INSIGHTFUL'],
      }}
      onToggle={() => {}}
    />,
  );
  assert.match(html, />1,100</);
  assert.doesNotMatch(html, /1.1천/);
  assert.equal((html.match(/aria-pressed="true"/g) ?? []).length, 2);
});

it('keeps the full picker available in the empty and anonymous states', () => {
  const html = renderToStaticMarkup(
    <ReactionMenuBody
      language="ko"
      summary={{ total: 0, byKind: {}, myKinds: [] }}
      onToggle={() => {}}
      loginNotice
    />,
  );
  assert.match(html, /첫 반응을 남겨보세요/);
  assert.match(html, /로그인이 필요해요/);
  assert.equal((html.match(/aria-pressed=/g) ?? []).length, 16);
});

it('announces a failed update without removing the controls', () => {
  const html = renderToStaticMarkup(
    <ReactionMenuBody
      language="ko"
      summary={{ total: 0, byKind: {}, myKinds: [] }}
      onToggle={() => {}}
      error="저장 실패"
    />,
  );
  assert.match(html, /role="alert"[^>]*>저장 실패/);
  assert.equal((html.match(/aria-pressed=/g) ?? []).length, 16);
});
