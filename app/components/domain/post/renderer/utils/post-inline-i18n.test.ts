/// <reference types="node" />

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';

import type { InlineNode } from '~/common/types/post-blocks-v1.types';

import { resolveEffectiveI18nLocale } from './post-document-i18n';
import {
  applyI18nPlainTextToInlineNodes,
  inlineNodesSourceHash,
  resolveInlineI18n,
} from './post-inline-i18n';

describe('inlineNodesSourceHash', () => {
  it('matches Node SHA-256 hex of canonical inline JSON (crypto-js compatible)', async () => {
    const nodes = [{ type: 'text' as const, text: 'Hello' }];
    const canonicalJson = JSON.stringify([{ text: 'Hello', type: 'text' }]);
    const expected = createHash('sha256').update(canonicalJson, 'utf8').digest('hex');

    assert.equal(await inlineNodesSourceHash(nodes), expected);
  });
});

describe('post content translation fallback', () => {
  const sourceNodes: InlineNode[] = [
    { type: 'text', text: '원문', marks: { bold: true } },
  ];
  const translatedNodes: InlineNode[] = [
    { type: 'text', text: 'Translation', marks: { bold: true } },
  ];

  it('uses rich translated nodes when their source hash and inline structure match', async () => {
    const result = await resolveInlineI18n({
      i18nByBlockId: {
        block: {
          '$inline:content': {
            en: {
              version: 1,
              sourceHash: await inlineNodesSourceHash(sourceNodes),
              nodes: translatedNodes,
            },
          },
          content: { en: 'Plain fallback' },
        },
      },
      blockId: 'block',
      key: 'content',
      locale: 'en',
      sourceNodes,
    });
    assert.deepEqual(result, { localizedNodes: translatedNodes });
  });

  it('falls back to the requested locale plain text when rich nodes have a stale source hash', async () => {
    const result = await resolveInlineI18n({
      i18nByBlockId: {
        block: {
          '$inline:content': {
            en: {
              version: 1,
              sourceHash: await inlineNodesSourceHash(textNodes('다른 원문')),
              nodes: translatedNodes,
            },
          },
          content: { en: '  Plain fallback  ', ja: '別の言語' },
        },
      },
      blockId: 'block',
      key: 'content',
      locale: 'en',
      sourceNodes,
    });
    assert.deepEqual(result, { plainText: 'Plain fallback' });
  });

  it('rejects changed inline metadata even when the source hash matches', async () => {
    const result = await resolveInlineI18n({
      i18nByBlockId: {
        block: {
          '$inline:content': {
            en: {
              version: 1,
              sourceHash: await inlineNodesSourceHash(sourceNodes),
              nodes: textNodes('Removed bold mark'),
            },
          },
          content: { en: 'Fallback preserving the original rendering path' },
        },
      },
      blockId: 'block',
      key: 'content',
      locale: 'en',
      sourceNodes,
    });
    assert.deepEqual(result, {
      plainText: 'Fallback preserving the original rendering path',
    });
  });

  it('keeps source text when the requested locale is missing or translation is disabled', async () => {
    const input = {
      i18nByBlockId: { block: { content: { en: 'English only' } } },
      blockId: 'block',
      key: 'content',
      sourceNodes,
    };
    assert.deepEqual(await resolveInlineI18n({ ...input, locale: 'ja' }), {
      plainText: undefined,
    });
    assert.deepEqual(await resolveInlineI18n({ ...input, locale: null }), {});
    assert.equal(
      resolveEffectiveI18nLocale({ postLang: 'ko-KR', i18nLocale: 'ko' }),
      null,
    );
    assert.equal(resolveEffectiveI18nLocale({ postLang: 'ko', i18nLocale: 'en' }), 'en');
    assert.equal(resolveEffectiveI18nLocale({ postLang: 'ko' }), null);
  });
});

describe('plain inline translation fallback', () => {
  it('preserves a source link destination and title even for a URL-shaped label', () => {
    const sourceNodes = [
      {
        type: 'link',
        href: 'https://example.com/original',
        title: 'Original title',
        children: [
          {
            type: 'text',
            text: '원문',
            marks: { bold: true },
            style: { textColor: 'red' },
          },
        ],
      },
    ] satisfies InlineNode[];

    assert.deepEqual(
      applyI18nPlainTextToInlineNodes(sourceNodes, 'https://example.org/번역'),
      [
        {
          ...sourceNodes[0],
          children: [
            {
              type: 'text',
              text: 'https://example.org/번역',
              marks: { bold: true },
              style: { textColor: 'red' },
            },
          ],
        },
      ],
    );
    assert.equal(sourceNodes[0].children[0].text, '원문');
  });
});

function textNodes(text: string): InlineNode[] {
  return [{ type: 'text', text }];
}
