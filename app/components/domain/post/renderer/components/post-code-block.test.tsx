/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import type { CodeBlock } from '~/common/types/post-blocks-v1.types';
import { highlightCode } from '~/lib/shiki/code-highlight';

import { PostBlockRenderer } from '../post-block-renderer';
import { PostCodeBlock } from './post-code-block';

const block: CodeBlock = {
  id: 'code',
  type: 'code',
  filename: 'example.ts',
  language: 'typescript',
  code: 'const markup = "<script>alert(1)</script>";',
};

describe('code highlighting rendering contract', () => {
  it('SSR immediately renders escaped original code when no server result is supplied', () => {
    const markup = renderToStaticMarkup(<PostCodeBlock block={block} />);
    assert.match(markup, /data-highlight-source="plain"/);
    assert.match(markup, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.doesNotMatch(markup, /<script|aria-busy|shiki-themes/);
    assert.match(markup, /aria-label="코드 복사"/);
  });

  it('renders dual-theme server HTML on the server, including a matching measurement body', async () => {
    const html = await highlightCode(block.code, block.language);
    assert.ok(html);
    for (const measurement of [false, true]) {
      const markup = renderToStaticMarkup(
        <PostCodeBlock
          block={block}
          codeHtmlsById={{ code: html }}
          measurement={measurement}
        />,
      );
      assert.match(markup, /data-highlight-source="server"/);
      assert.match(markup, /--shiki-light:/);
      assert.match(markup, /--shiki-dark:/);
      assert.doesNotMatch(markup, /<pre[^>]*tabindex|<script/);
      if (measurement) assert.doesNotMatch(markup, /aria-label="코드 복사"/);
    }
  });

  it('the public plain presentation option overrides supplied server HTML', () => {
    const markup = renderToStaticMarkup(
      <PostBlockRenderer
        block={block}
        assets={{ codeHtmlsById: { code: '<pre><code>OLD_RESULT</code></pre>' } }}
        presentation={{ codeHighlight: 'plain' }}
      />,
    );
    assert.match(markup, /data-highlight-source="plain"/);
    assert.doesNotMatch(markup, /OLD_RESULT/);
    assert.match(markup, /&lt;script&gt;/);
  });
});
