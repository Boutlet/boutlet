import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';
import { history, redo, undo } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';

import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

import {
  cryptoTickerPropsFromAsset,
  insertCryptoTicker,
  rankCryptoTickerResults,
} from '../blocks/crypto-ticker-editor-utils';
import { createPostEditorSchema } from '../schema/post-editor-schema';
import { assertEditorDocumentSupported } from './assert-editor-document';
import { hasPublishableContent } from './has-publishable-content';
import { EditorHydrationError, getInitialEditorBlocks } from './initial-editor-blocks';

const identity = { assetSlug: 'bitcoin', symbol: 'BTC' };

test('ticker canonical hydration and draft reopen preserve only stable identity', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: getInitialEditorBlocks({
      structure: {
        version: 1,
        blocks: [{ id: 'ticker', type: 'cryptoTicker', ...identity }],
      },
    }),
  });
  try {
    const block = editor.document[0];
    assert.equal(block.id, 'ticker');
    assert.equal(block.type, 'cryptoTicker');
    assert.deepEqual(block.props, identity);
    assert.equal(block.content, undefined);
    assert.equal(hasPublishableContent(editor.document), true);
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
    const reopened = BlockNoteEditor.create({
      schema: createPostEditorSchema(),
      initialContent: JSON.parse(JSON.stringify(editor.document)),
    });
    assert.deepEqual(reopened.document, editor.document);
    reopened._tiptapEditor.destroy();
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('incomplete identity cannot publish/autosave and malformed stored widgets are not silently dropped', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ type: 'cryptoTicker', props: { symbol: 'BTC' } }],
  });
  try {
    assert.equal(hasPublishableContent(editor.document), false);
    assert.throws(() => assertEditorDocumentSupported(editor.document), /asset|ticker/i);
    assert.throws(
      () =>
        getInitialEditorBlocks({
          structure: {
            version: 1,
            blocks: [
              { id: 'invalid', type: 'cryptoTicker', assetSlug: '../btc', symbol: 'BTC' },
            ],
          },
        }),
      EditorHydrationError,
    );
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('insertion preserves surrounding prose, creates typing position, and supports one undo/redo', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'prose', type: 'paragraph', content: 'Keep this sentence' }],
  });
  t.mock.method(editor, 'focus', () => {});
  try {
    const before = editor.transact((tr) => tr.doc.toJSON());
    let state = EditorState.create({
      schema: editor.pmSchema,
      doc: editor.transact((tr) => tr.doc),
      plugins: [history()],
    });
    let replacement: Transaction;
    editor.transact((tr) => {
      replacement = tr;
      assert.equal(insertCryptoTicker(editor, 'prose', identity), true);
    });
    state = state.apply(replacement!);
    assert.equal(editor.document[0].type, 'paragraph');
    assert.equal(editor.document[1].type, 'cryptoTicker');
    assert.equal(editor.getTextCursorPosition().block.id, editor.document[2].id);
    const after = state.doc.toJSON();
    assert.equal(
      undo(state, (tr) => {
        state = state.apply(tr);
      }),
      true,
    );
    assert.deepEqual(state.doc.toJSON(), before);
    assert.equal(
      redo(state, (tr) => {
        state = state.apply(tr);
      }),
      true,
    );
    assert.deepEqual(state.doc.toJSON(), after);
    const saved = editor.document;
    assert.equal(insertCryptoTicker(editor, 'missing-anchor', identity), false);
    assert.equal(
      insertCryptoTicker(editor, 'prose', { assetSlug: '', symbol: '' }),
      false,
    );
    assert.deepEqual(editor.document, saved);
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('insertion from a list inside paid content stays inside that paywall', (t) => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      {
        id: 'paid',
        type: 'paywall',
        props: {
          key: 'pw_ticker',
          optionsJson: JSON.stringify([
            {
              id: 'option',
              network: 'giwa-sepolia',
              token: 'tUSDC',
              price: '1',
              isDefault: 'true',
            },
          ]),
        },
        children: [
          {
            id: 'list',
            type: 'bulletListItem',
            content: 'Paid list',
            children: [
              { id: 'nested', type: 'bulletListItem', content: 'Paid nested item' },
            ],
          },
        ],
      },
    ],
  });
  t.mock.method(editor, 'focus', () => {});
  try {
    assert.equal(insertCryptoTicker(editor, 'nested', identity), true);
    assert.equal(editor.document.length, 1);
    assert.equal(editor.document[0].children[1].type, 'cryptoTicker');
    assert.equal(editor.getParentBlock(editor.document[0].children[1].id)?.id, 'paid');
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('search ranking prefers exact symbols and deduplicates slug while preserving distinct assets', () => {
  const asset = (slug: string, symbol: string) =>
    ({
      slug,
      symbol,
      stats: { price: 42 },
      miniChart24h: [{ price: 42 }],
    }) as CryptoAsset;
  const results = rankCryptoTickerResults(
    [
      asset('wrapped-bitcoin', 'WBTC'),
      asset('bitcoin', 'BTC'),
      asset('bitcoin', 'BTC'),
      asset('bitcoin-other', 'BTC'),
    ],
    'btc',
  );
  assert.deepEqual(
    results.map((item) => item.slug),
    ['bitcoin', 'bitcoin-other', 'wrapped-bitcoin'],
  );
  assert.deepEqual(cryptoTickerPropsFromAsset(results[0]), identity);
});
