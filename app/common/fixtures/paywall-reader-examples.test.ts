import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildPaywallReaderExample,
  type PaywallReaderExampleLocale,
} from './paywall-reader-examples';

const languages: PaywallReaderExampleLocale[] = ['en', 'ja', 'ko'];

test('localized thumbnail and structure fixtures contain only public sandbox data', () => {
  const ids = new Set<string>();
  const titles = new Set<string>();
  for (const language of languages) {
    for (const withThumbnail of [true, false]) {
      const fixture = buildPaywallReaderExample({ language, withThumbnail });
      assert.equal(fixture.language, language);
      assert.equal(fixture.variant, withThumbnail ? 'thumbnail' : 'structure');
      assert.equal(
        fixture.thumbnailUrl,
        withThumbnail ? '/docs/editor/observation.svg' : undefined,
      );
      assert.deepEqual(fixture.options[0], {
        id: `${fixture.id}-bout`,
        tokenSymbol: 'BOUT',
        priceDisplay: '10',
        network: 'giwa-sepolia',
        caip: 'eip155:91342',
        chainId: 91342,
        tokenDecimals: 18,
        priceAtomic: '10000000000000000000',
        isDefault: true,
      });
      assert.ok(fixture.sandboxNotice.includes('GIWA Sepolia'));
      assert.ok(!ids.has(fixture.id));
      ids.add(fixture.id);
      titles.add(fixture.title);
      assert.deepEqual(
        fixture.unlockedDocument.blocks.map((block) => block.type),
        ['heading', 'paragraph', 'list'],
      );
      assert.deepEqual(
        fixture.structurePreview.items.map((item) => item.type),
        ['heading', 'paragraph', 'list'],
      );
      const serialized = JSON.stringify(fixture);
      assert.ok(
        !/https?:|0x[0-9a-f]{40}|payTo|txHash|accesses|purchaseCount/i.test(serialized),
      );
      assert.deepEqual(JSON.parse(serialized), fixture);
    }
  }
  assert.equal(titles.size, languages.length);
});

test('building a fresh example cannot retain another reader’s local changes', () => {
  const first = buildPaywallReaderExample();
  first.options[0].priceDisplay = '999';
  first.structurePreview.items.splice(0);
  first.unlockedDocument.blocks.splice(0);
  const second = buildPaywallReaderExample();
  assert.equal(second.options[0].priceDisplay, '10');
  assert.equal(second.structurePreview.items.length, 3);
  assert.equal(second.unlockedDocument.blocks.length, 3);
});

test('unsupported runtime locales fail instead of borrowing an unrelated example', () => {
  assert.throws(
    () => buildPaywallReaderExample({ language: 'fr' as PaywallReaderExampleLocale }),
    /Unsupported paywall example locale/,
  );
});
