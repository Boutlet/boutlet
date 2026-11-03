import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';
import { history, redo, undo } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';

import { createPostEditorSchema } from '../schema/post-editor-schema';
import { assertEditorDocumentSupported } from '../serialization/assert-editor-document';
import {
  assertPaywallDocument,
  collectPaywallDocument,
  createPaywallKey,
  createPaywallOption,
  getPaywallInsertionTarget,
  getPaywallTransitionError,
  hasRevisablePaywallOptions,
  insertPaywallGroup,
  parsePaywallOptions,
  PAYWALL_EXPLICIT_UNWRAP_META,
  type PaywallBlockLike,
  type PaywallEditorValue,
  unwrapPaywallGroup,
  validatePaywallPrice,
} from './paywall-document';
import {
  paywallBlocksFromProseMirror,
  PostEditorPaywallGuardExtension,
} from './paywall-guard';

const option = {
  id: 'pwo_existing',
  optionLabel: '',
  network: 'GIWA_SEPOLIA',
  token: 'T_USDC',
  price: '0.50',
  payTo: '0xabc',
  settlementMethod: 'x402',
  isDefault: 'true',
};
const value: PaywallEditorValue = {
  key: 'pw_existing',
  title: 'Public introduction',
  description: 'Public summary',
  optionsJson: JSON.stringify([option]),
  thumbnailJson: '{"fileId":"preview"}',
};
const paid = (key = value.key): PaywallBlockLike => ({
  id: `group_${key}`,
  type: 'paywall',
  props: { ...value, key },
  children: [{ id: 'private', type: 'paragraph', props: {}, children: [] }],
});

test('decimal prices validate exactly without rounding and use each token precision', () => {
  for (const price of ['0.000001', ' 1.20 ', '9007199254740993.123456'])
    assert.equal(validatePaywallPrice(price, 6), true);
  for (const price of ['', '0', '000.000', '-1', '1e6', '1,000', '.1', '1.', '0.0000001'])
    assert.equal(validatePaywallPrice(price, 6), false);
  assert.equal(validatePaywallPrice('1.000000000000000001', 18), true);
  assert.equal(validatePaywallPrice('1.1', 0), false);
  assert.equal(validatePaywallPrice('1', 0), true);
});

test('option parsing retains metadata and rejects malformed, duplicate, and missing default inputs', () => {
  const original = { ...option, futureSetting: { preserve: true } };
  assert.deepEqual(parsePaywallOptions(JSON.stringify([original])), [original]);
  const eight = Array.from({ length: 8 }, (_, index) => ({
    ...original,
    id: `option-${index}`,
    token: `TOKEN${index}`,
    isDefault: index === 0 ? 'true' : 'false',
  }));
  assert.equal(parsePaywallOptions(JSON.stringify(eight)).length, 8);
  assert.throws(
    () =>
      parsePaywallOptions(
        JSON.stringify([
          ...eight,
          { ...eight[0], id: 'ninth', token: 'TOKEN8', isDefault: 'false' },
        ]),
      ),
    /invalid-options/,
  );
  for (const options of [
    [],
    [{ ...option, price: '0' }],
    [option, option],
    [{ ...option, isDefault: 'false' }],
  ])
    assert.throws(() => parsePaywallOptions(JSON.stringify(options)), /invalid-options/);
  assert.throws(() => parsePaywallOptions('{'), /invalid-options/);
  const created = createPaywallOption(
    { network: 'GIWA_SEPOLIA', tokenSymbol: 'T_USDC' },
    '2',
  );
  assert.match(created.id, /^pwo_[a-f0-9]+$/);
  assert.equal(created.price, '2');
  assert.equal(created.isDefault, 'true');
  assert.notEqual(
    created.id,
    createPaywallOption({ network: 'GIWA_SEPOLIA', tokenSymbol: 'T_USDC' }).id,
  );
  assert.match(createPaywallKey(), /^pw_[a-f0-9]+$/);
});

test('only root paywalls with unique identities and one settlement network can be saved', () => {
  assert.doesNotThrow(() => assertPaywallDocument([paid()]));
  assert.throws(() => assertPaywallDocument([paid(), paid()]), /duplicate-key/);
  assert.throws(
    () => assertPaywallDocument([{ ...paid(), children: [paid('nested')] }]),
    /nested-paywall/,
  );
  assert.throws(
    () =>
      assertPaywallDocument([{ id: 'list', type: 'bulletListItem', children: [paid()] }]),
    /nested-paywall/,
  );
  const second = paid('second');
  second.props!.optionsJson = JSON.stringify([{ ...option, network: 'OTHER' }]);
  assert.throws(() => assertPaywallDocument([paid(), second]), /mixed-network/);
});

test('published key/payment topology is fixed but metadata and body remain editable', () => {
  const before = [paid()];
  const metadata = [
    { ...paid(), props: { ...value, title: 'New public title', thumbnailJson: '' } },
  ];
  const body = [{ ...paid(), children: [{ id: 'new-private', type: 'paragraph' }] }];
  const changedPrice = [
    {
      ...paid(),
      props: { ...value, optionsJson: JSON.stringify([{ ...option, price: '3' }]) },
    },
  ];
  const policy = { published: true, enabled: true };
  assert.equal(getPaywallTransitionError(before, metadata, policy), null);
  assert.equal(getPaywallTransitionError(before, body, policy), null);
  assert.equal(
    getPaywallTransitionError(before, changedPrice, { ...policy, paymentEditable: true }),
    null,
  );
  for (const after of [[], [paid(), paid('new')]])
    assert.equal(
      getPaywallTransitionError(before, after, { ...policy, paymentEditable: true }),
      'published-payment',
    );
  for (const after of [[], [paid(), paid('new')], changedPrice])
    assert.equal(getPaywallTransitionError(before, after, policy), 'published-payment');
  assert.equal(
    getPaywallTransitionError(before, [], { ...policy, history: true }),
    'published-payment',
  );
  assert.equal(
    getPaywallTransitionError([], before, { published: false, enabled: false }),
    'paywall-unavailable',
  );
});

test('only an active V3 option enables published payment revisions', () => {
  assert.equal(hasRevisablePaywallOptions(null), false);
  assert.equal(
    hasRevisablePaywallOptions({
      paid: { options: [{ isActive: true, routerVersion: 1 }] },
    }),
    false,
  );
  assert.equal(
    hasRevisablePaywallOptions({
      paid: { options: [{ isActive: false, routerVersion: 2 }] },
    }),
    false,
  );
  assert.equal(
    hasRevisablePaywallOptions({
      paid: { options: [{ isActive: true, routerVersion: 2 }] },
    }),
    true,
  );
});

test('sale policy survives editor serialization and published transactions cannot change or remove it', () => {
  const salePolicyJson = JSON.stringify({
    saleEndsAt: '2026-11-02T00:00:00.000Z',
    freeUnlockAfterSale: true,
  });
  const original = { ...paid(), props: { ...value, salePolicyJson } };
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [original as never],
  });
  try {
    const block = editor.document[0];
    if (block.type !== 'paywall') assert.fail('The paid section was lost');
    assert.equal(block.props.salePolicyJson, salePolicyJson);
    const before = editor.document;
    const metadata = [
      { ...original, props: { ...original.props, title: 'Updated title' } },
    ];
    assert.equal(
      getPaywallTransitionError(before, metadata, { published: true, enabled: true }),
      null,
    );
    for (const salePolicy of [
      '',
      JSON.stringify({ saleEndsAt: null, freeUnlockAfterSale: false }),
      JSON.stringify({ saleEndsAt: '2026-11-03T00:00:00Z', freeUnlockAfterSale: true }),
      JSON.stringify({ saleEndsAt: '2026-11-02T00:00:00Z', freeUnlockAfterSale: false }),
    ]) {
      const changed = [
        { ...original, props: { ...original.props, salePolicyJson: salePolicy } },
      ];
      assert.equal(
        getPaywallTransitionError(before, changed, {
          published: true,
          enabled: true,
          history: true,
        }),
        'published-payment',
      );
      assert.equal(
        getPaywallTransitionError(before, changed, { published: false, enabled: true }),
        null,
      );
    }
    assert.throws(
      () =>
        assertPaywallDocument([
          { ...original, props: { ...original.props, salePolicyJson: '{}' } },
        ]),
      /invalid-sale-policy/,
    );
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('paid children cannot silently escape through outdent/drag; confirmed draft unwrap and undo are allowed', () => {
  const before = [paid()];
  const publicChild = paid().children![0];
  assert.equal(
    getPaywallTransitionError(before, [publicChild], { published: false, enabled: true }),
    'protected-boundary',
  );
  assert.equal(
    getPaywallTransitionError(before, [publicChild], {
      published: false,
      enabled: true,
      unwrappedKeys: [value.key],
    }),
    null,
  );
  assert.equal(
    getPaywallTransitionError(before, [publicChild], {
      published: false,
      enabled: true,
      history: true,
    }),
    null,
  );
  assert.equal(
    getPaywallTransitionError(before, [{ ...paid(), children: [] }, publicChild], {
      published: false,
      enabled: true,
      unwrappedKeys: [value.key],
    }),
    'protected-boundary',
  );
  assert.equal(
    getPaywallTransitionError(before, [{ id: 'different-public', type: 'paragraph' }], {
      published: false,
      enabled: true,
    }),
    'protected-boundary',
  );
});

test('wrapping and unwrapping preserve block IDs, marks, media references and option identity in one transaction', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'intro', type: 'paragraph', content: 'Public' },
      {
        id: 'private',
        type: 'paragraph',
        content: [{ type: 'text', text: 'Paid', styles: { bold: true } }],
      },
      {
        id: 'image',
        type: 'image',
        props: { fileId: 'file-paid', url: 'https://test/image.png' },
      },
    ],
  });
  try {
    const selectedBefore = editor.document.slice(1);
    const target = getPaywallInsertionTarget(editor, ['private', 'image']);
    const group = insertPaywallGroup(editor, value, target);
    assert.equal(group.type, 'paywall');
    assert.deepEqual(editor.document[1].children, selectedBefore);
    assert.equal(collectPaywallDocument(editor.document).paywalls.size, 1);
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
    assert.throws(
      () => getPaywallInsertionTarget(editor, ['private']),
      /invalid-selection/,
    );
    const result = unwrapPaywallGroup(editor, group.id);
    assert.deepEqual(result.insertedBlocks, selectedBefore);
    assert.deepEqual(editor.document.slice(1), selectedBefore);
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('empty insertion remains outside an existing paid group and refuses stale selection', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [{ id: 'intro', type: 'paragraph', content: 'Public' }],
  });
  try {
    const first = insertPaywallGroup(editor, value, {
      anchorId: 'intro',
      wrapBlockIds: [],
    });
    const second = insertPaywallGroup(
      editor,
      { ...value, key: 'another' },
      { anchorId: first.id, wrapBlockIds: [] },
    );
    assert.equal(second.children.length, 1);
    assert.equal(editor.document.filter((b) => b.type === 'paywall').length, 2);
    assert.throws(
      () =>
        insertPaywallGroup(
          editor,
          { ...value, key: 'stale' },
          { anchorId: 'missing', wrapBlockIds: [] },
        ),
      /invalid-selection/,
    );
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('real ProseMirror guard rejects keyboard-equivalent deletion and allows metadata transactions', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      { id: 'intro', type: 'paragraph', content: 'Public' },
      {
        id: 'paid',
        type: 'paywall',
        props: value,
        children: [{ id: 'private', type: 'paragraph', content: 'Private' }],
      },
    ],
  });
  try {
    const extension = PostEditorPaywallGuardExtension({ published: true, enabled: true })(
      { editor },
    );
    let state = EditorState.create({
      schema: editor.pmSchema,
      doc: editor.transact((tr) => tr.doc),
      plugins: [...extension.prosemirrorPlugins],
    });
    const before = state.doc.toJSON();
    const paidPos = state.doc.content.firstChild!.firstChild!.nodeSize + 1;
    const deleteTransaction = state.tr.delete(
      paidPos,
      paidPos + state.doc.content.firstChild!.child(1).nodeSize,
    );
    state = state.applyTransaction(deleteTransaction).state;
    assert.deepEqual(state.doc.toJSON(), before);
    const metadataTransaction = state.tr.setNodeMarkup(paidPos + 1, undefined, {
      ...state.doc.nodeAt(paidPos + 1)!.attrs,
      title: 'Edited',
    });
    state = state.applyTransaction(metadataTransaction).state;
    assert.equal(paywallBlocksFromProseMirror(state.doc)[1].props!.title, 'Edited');
    const beforePolicy = state.doc.toJSON();
    const policyTransaction = state.tr.setNodeMarkup(paidPos + 1, undefined, {
      ...state.doc.nodeAt(paidPos + 1)!.attrs,
      salePolicyJson: JSON.stringify({
        saleEndsAt: '2026-11-02T00:00:00Z',
        freeUnlockAfterSale: true,
      }),
    });
    state = state.applyTransaction(policyTransaction).state;
    assert.deepEqual(state.doc.toJSON(), beforePolicy);
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('confirmed unwrap is one undoable change and guard retains restored payment identity', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      {
        id: 'paid',
        type: 'paywall',
        props: value,
        children: [{ id: 'private', type: 'paragraph', content: 'Private' }],
      },
      { id: 'after', type: 'paragraph', content: 'Public' },
    ],
  });
  try {
    const extension = PostEditorPaywallGuardExtension({
      published: false,
      enabled: true,
    })({ editor });
    let state = EditorState.create({
      schema: editor.pmSchema,
      doc: editor.transact((tr) => tr.doc),
      plugins: [history(), ...extension.prosemirrorPlugins],
    });
    const before = state.doc.toJSON();
    let mutation!: Transaction;
    editor.transact((tr) => {
      mutation = tr;
      unwrapPaywallGroup(editor, 'paid');
    });
    assert.deepEqual(mutation.getMeta(PAYWALL_EXPLICIT_UNWRAP_META), [value.key]);
    state = state.applyTransaction(mutation).state;
    assert.equal(
      paywallBlocksFromProseMirror(state.doc).some((b) => b.type === 'paywall'),
      false,
    );
    undo(state, (tr) => {
      state = state.applyTransaction(tr).state;
    });
    assert.deepEqual(state.doc.toJSON(), before);
    redo(state, (tr) => {
      state = state.applyTransaction(tr).state;
    });
    assert.equal(
      paywallBlocksFromProseMirror(state.doc).some((b) => b.type === 'paywall'),
      false,
    );
  } finally {
    editor._tiptapEditor.destroy();
  }
});

test('native paid-paragraph typing passes the guard and remains a saveable child document', () => {
  const editor = BlockNoteEditor.create({
    schema: createPostEditorSchema(),
    initialContent: [
      {
        id: 'paid',
        type: 'paywall',
        props: value,
        children: [{ id: 'private', type: 'paragraph', content: 'Private' }],
      },
    ],
  });
  try {
    const extension = PostEditorPaywallGuardExtension({
      published: false,
      enabled: true,
    })({ editor });
    let state = EditorState.create({
      schema: editor.pmSchema,
      doc: editor.transact((tr) => tr.doc),
      plugins: [...extension.prosemirrorPlugins],
    });
    let textPosition = -1;
    state.doc.descendants((node, position) => {
      if (node.type.name === 'paragraph' && node.textContent === 'Private')
        textPosition = position + 1 + node.content.size;
    });
    assert.ok(textPosition > 0);
    let mutation!: Transaction;
    editor.transact((tr) => {
      mutation = tr.insertText(' edited', textPosition);
    });
    state = state.applyTransaction(mutation).state;
    assert.match(state.doc.textContent, /Private edited/);
    assert.match(JSON.stringify(editor.document[0].children), /Private edited/);
    assert.doesNotThrow(() => assertEditorDocumentSupported(editor.document));
    assert.equal(
      collectPaywallDocument(editor.document).paywalls.get(value.key)?.optionsJson,
      value.optionsJson,
    );
  } finally {
    editor._tiptapEditor.destroy();
  }
});
