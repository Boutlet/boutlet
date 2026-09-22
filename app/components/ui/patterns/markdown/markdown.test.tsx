/// <reference types="node" />

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { Markdown } from './markdown';

for (const language of ['ko', 'ja', 'en']) {
  for (const kind of ['terms', 'privacy']) {
    test(`renders the maintained ${kind}.${language}.md document with semantic headings and lists`, () => {
      const content = readFileSync(
        new URL(`../../../../../public/docs/${kind}.${language}.md`, import.meta.url),
        'utf8',
      );
      const markup = renderToStaticMarkup(<Markdown content={content} />);
      const heading = content.split('\n')[0].replace(/^# /, '');
      assert.match(markup, new RegExp(`<h1>${heading}</h1>`));
      assert.ok((markup.match(/<h2>/g) ?? []).length >= 10);
      assert.match(markup, /<li>/);
      if (kind === 'privacy') {
        assert.match(markup, /<table/);
        assert.match(markup, /<th>/);
        assert.match(markup, /<strong>/);
      } else {
        assert.match(markup, /<ol start="3">/);
        assert.match(markup, /<hr/);
      }
    });
  }
}

test('preserves Markdown emphasis, links and fenced code while omitting raw HTML', () => {
  const markup = renderToStaticMarkup(
    <Markdown
      content={
        '**강조** [지원](mailto:support@boutlet.io)\n\n```ts\nconst value = 1;\n```\n\n<script>alert(1)</script>'
      }
    />,
  );
  assert.match(markup, /<strong>강조<\/strong>/);
  assert.match(markup, /href="mailto:support@boutlet.io"/);
  assert.match(markup, /<pre><code class="language-ts">const value = 1;/);
  assert.doesNotMatch(markup, /<script|alert\(1\)/);
});
