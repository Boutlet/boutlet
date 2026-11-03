import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { BlockNoteEditor } from '@boutlet/blocknote-core';
import * as extensions from '@boutlet/blocknote-core/extensions';
import { en, ja, ko } from '@boutlet/blocknote-core/locales';
import * as jsxRuntime from 'react/jsx-runtime';
import ts from 'typescript';

import { createUiTranslator } from '~/lib/i18n';

import { paywallCopy } from '../paywall/paywall-copy';
import { createPostEditorSchema } from '../schema/post-editor-schema';

type GetItems = typeof import('./boutlet-editor-view').getBoutletSlashMenuItems;

// Exercise the real menu factory and BlockNote dictionaries without importing
// browser-only CSS or mounting the editor's floating controls in Node.
function menuFactory(language: 'en' | 'ko' | 'ja'): GetItems {
  const source = ts.transpileModule(
    readFileSync(new URL('./boutlet-editor-view.tsx', import.meta.url), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
  ).outputText;
  const exports: { getBoutletSlashMenuItems?: GetItems } = {};
  new Function('require', 'exports', source)((name: string) => {
    if (name === 'react/jsx-runtime') return jsxRuntime;
    if (name === '@boutlet/blocknote-core/extensions') return extensions;
    if (name === '~/lib/i18n')
      return { uiText: createUiTranslator(language), browserUiLanguage: () => language };
    if (name === '../paywall/paywall-copy') return { paywallCopy };
    return {};
  }, exports);
  return exports.getBoutletSlashMenuItems!;
}

for (const [language, dictionary] of [
  ['en', en],
  ['ko', ko],
  ['ja', ja],
] as const) {
  test(`${language}: gallery shares one media group and ticker has its own tools group`, () => {
    const editor = BlockNoteEditor.create({
      schema: createPostEditorSchema(language),
      dictionary,
    });
    try {
      let tickerOpens = 0;
      const items = menuFactory(language)(editor, null, {
        disabled: false,
        create: () => tickerOpens++,
        edit: () => {},
      });
      const mediaGroup = dictionary.slash_menu.image.group;
      const gallery = items.find((item) => item.aliases?.includes('carousel'))!;
      const ticker = items.find((item) => item.aliases?.includes('ticker'))!;
      assert.equal(gallery.group, mediaGroup);
      assert.equal(ticker.group, { en: 'Tools', ko: '도구', ja: 'ツール' }[language]);
      const mediaIndices = items.flatMap((item, index) =>
        item.group === mediaGroup ? [index] : [],
      );
      assert.equal(mediaIndices.length, 3);
      assert.equal(mediaIndices.at(-1)! - mediaIndices[0] + 1, mediaIndices.length);
      assert.equal(items[mediaIndices.at(-1)!], gallery);
      const headers = items
        .filter((item, index) => item.group && item.group !== items[index - 1]?.group)
        .map((item) => item.group);
      assert.equal(new Set(headers).size, headers.length);
      assert.ok(
        headers.includes(dictionary.slash_menu.table.group),
        'the existing advanced group remains',
      );
      ticker.onItemClick();
      assert.equal(tickerOpens, 1);
      assert.equal(
        menuFactory(language)(editor, null, {
          disabled: true,
          create: () => {},
          edit: () => {},
        }).some((item) => item.aliases?.includes('ticker')),
        false,
      );
    } finally {
      editor._tiptapEditor.destroy();
    }
  });
}
