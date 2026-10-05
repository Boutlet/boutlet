/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PostBlock, PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

import type { RenderPaywallsByKey } from '../types/post-renderer.types';
import { removeTrailingEmptyParagraph } from './post-remove-trailing-empty';
import {
  buildRenderBlockI18nMaps,
  buildRenderUnits,
  flattenBlocksForClamp,
} from './post-render-units';

const empty = (id: string): PostBlock => ({ id, type: 'paragraph', content: [] });
const text = (id: string): PostBlock => ({
  id,
  type: 'paragraph',
  content: [{ type: 'text', text: '본문' }],
});

describe('post document normalization', () => {
  it('removes every trailing empty paragraph while retaining intentional interior spacing', () => {
    const blocks = [empty('before'), text('body'), empty('after-1'), empty('after-2')];
    assert.deepEqual(removeTrailingEmptyParagraph(blocks), blocks.slice(0, 2));
    assert.equal(blocks.length, 4);
  });

  it('handles NBSP, whitespace, breaks and empty links as empty text', () => {
    const blocks: PostBlock[] = [
      text('body'),
      {
        id: 'empty',
        type: 'paragraph',
        content: [
          { type: 'text', text: '\u00a0 \t' },
          { type: 'br' },
          { type: 'link', href: 'https://example.com', children: [] },
        ],
      },
    ];
    assert.deepEqual(removeTrailingEmptyParagraph(blocks), [blocks[0]]);
  });

  it('retains mentions and returns the original array when no normalization is needed', () => {
    const blocks: PostBlock[] = [
      {
        id: 'mention',
        type: 'paragraph',
        content: [{ type: 'mention', handle: 'boutlet' }],
      },
    ];
    assert.equal(removeTrailingEmptyParagraph(blocks), blocks);
    assert.deepEqual(removeTrailingEmptyParagraph([empty('one'), empty('two')]), []);
  });

  it('normalizes root and unlocked paywall children without mutating either source', () => {
    const children = [text('paid'), empty('paid-empty-1'), empty('paid-empty-2')];
    const document: PostDocumentV1 = {
      version: 1,
      blocks: [
        text('free'),
        { id: 'paywall', type: 'paywall', key: 'open' },
        empty('end'),
      ],
    };
    const paywallsByKey = {
      open: { structure: { version: 1, blocks: children } },
    } as unknown as RenderPaywallsByKey;
    const units = buildRenderUnits({ document, paywallsByKey });
    assert.deepEqual(
      units.map((unit) => unit.kind),
      ['block', 'paywall-group'],
    );
    assert.deepEqual(
      flattenBlocksForClamp(units).map((block) => block.id),
      ['free', 'paid'],
    );
    assert.equal(document.blocks.length, 3);
    assert.equal(children.length, 3);
  });

  it('keeps locked paywalls atomic and preserves an unlocked group normalized to empty', () => {
    const document: PostDocumentV1 = {
      version: 1,
      blocks: [
        { id: 'locked', type: 'paywall', key: 'locked' },
        { id: 'open', type: 'paywall', key: 'open' },
      ],
    };
    const paywallsByKey = {
      open: { structure: { version: 1, blocks: [empty('empty')] } },
    } as unknown as RenderPaywallsByKey;
    const units = buildRenderUnits({ document, paywallsByKey });
    assert.equal(units[0].kind, 'block');
    assert.equal(units[1].kind, 'paywall-group');
    assert.deepEqual(
      flattenBlocksForClamp(units).map((block) => block.id),
      ['locked'],
    );
  });
});

it('scopes paywall translation maps by block identity and preserves legacy document fallback', () => {
  const root = text('same-id');
  const child = text('same-id');
  const global = { 'same-id': { content: { en: 'Public English' } } };
  const own = { 'same-id': { content: { en: 'Paywall English' } } };
  const document: PostDocumentV1 = {
    version: 1,
    blocks: [root, { id: 'gate', type: 'paywall', key: 'open' }],
  };
  for (const value of [own, null, undefined]) {
    const units = buildRenderUnits({
      document,
      paywallsByKey: {
        open: { structure: { version: 1, blocks: [child] }, i18nByBlockId: value },
      } as unknown as RenderPaywallsByKey,
    });
    const maps = buildRenderBlockI18nMaps(units, global);
    assert.equal(maps.get(root), global);
    assert.equal(maps.get(child), value ?? global);
  }
});
