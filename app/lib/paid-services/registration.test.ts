import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  buildProvider,
  buildRegistrationPaymentOptions,
  defaultRegistrationWallet,
  editableServiceSchema,
  exampleSchema,
  initialRegistrationPrices,
  isRegistrationPriceInput,
  previewSchema,
  type ProductFields,
  readProvider,
  registrationAssetId,
  registrationEmbedPolicy,
  serviceRegistrationSource,
  serviceRegistrationText,
  validateProduct,
  validateProvider,
} from './registration';
import { readLegacyRegistrationDraft } from './registration-draft-legacy';
import type { RegistrationPaymentAsset, ServiceDto } from './types';

const bout: RegistrationPaymentAsset = {
  chainId: 91342,
  tokenAddress: '0x2222222222222222222222222222222222222222',
  tokenSymbol: 'BOUT',
  tokenDecimals: 18,
  networkName: 'GIWA Sepolia',
};
const wallet = '0x1111111111111111111111111111111111111111';
const choices = {
  wallets: [{ value: wallet, label: null, isPrimary: true }],
  paymentAssets: [bout],
};
const product: ProductFields = {
  title: 'Demo',
  description: 'Response',
  deliverables: 'One report',
  prices: [{ assetId: registrationAssetId(bout), amount: '1' }],
  wallet,
  visibility: 'PUBLIC',
  embed: 'OWNER_ONLY',
  trialDaily: 0,
  trialUser: 0,
};
test('registration stores the original and preserves translations for fields that did not change', () => {
  assert.deepEqual(serviceRegistrationText('시장 분석', '가격을 분석해요', 'en'), {
    sourceLocale: 'ko',
    title: { ko: '시장 분석' },
    description: { ko: '가격을 분석해요' },
  });
  const original = {
    sourceLocale: 'ja' as const,
    title: { en: 'Report', ja: '市場分析' },
    description: { en: 'Price analysis', ja: '価格を調べます' },
  };
  const existing = {
    title: original.title,
    description: original.description,
    i18n: original,
  };
  assert.deepEqual(serviceRegistrationSource(existing, 'en'), {
    title: '市場分析',
    description: '価格を調べます',
    sourceLocale: 'ja',
  });
  assert.deepEqual(serviceRegistrationText('市場分析', '新しい説明', 'en', existing), {
    ...original,
    description: { ja: '新しい説明' },
  });
});

test('registration requires both original fields and does not offer the legacy embed policy', () => {
  assert.equal(validateProduct(product, choices), null);
  assert.equal(validateProduct({ ...product, title: '   ' }, choices), 'missingInfo');
  assert.equal(registrationEmbedPolicy('ALLOWLIST'), 'OWNER_ONLY');
  assert.equal(registrationEmbedPolicy('PUBLIC'), 'PUBLIC');
});

test('a former tab-only draft restores original text, pricing, and an uploaded image', () => {
  const provider = { origin: '', execute: '/test', status: '', audience: '' };
  const fallback = {
    formatVersion: 2 as const,
    introduction: null,
    sourceLocale: 'en' as const,
    product,
    thumbnail: null,
    provider,
    schema: exampleSchema('en'),
    base: {},
    advanced: false,
    advancedText: '',
    step: 0,
  };
  const localDraft = {
    version: 2,
    data: { ...product, title: { ko: '분석' }, description: { ko: '주간 분석' } },
    thumbnail: { fileId: 'thumb', url: 'https://media.test/cover.webp' },
    provider,
    schema: '{"type":',
    base: {},
    advancedText: '',
    step: 1,
  };
  const migrated = readLegacyRegistrationDraft(localDraft, 'en', fallback);
  assert.equal(migrated?.sourceLocale, 'ko');
  assert.equal(migrated?.product.title, '분석');
  assert.deepEqual(migrated?.product.prices, product.prices);
  assert.deepEqual(migrated?.thumbnail, localDraft.thumbnail);
  assert.equal(migrated?.schema, '{"type":');
  assert.equal(migrated?.step, 2);
});

test('all example schemas render and string properties obey server limits', () => {
  for (const locale of ['ko', 'en', 'ja'] as const) {
    const schema = JSON.parse(exampleSchema(locale));
    assert.deepEqual(previewSchema(exampleSchema(locale)).schema, schema);
    for (const field of Object.values<{ description?: string }>(schema.properties)) {
      assert.ok(field.description?.trim());
    }
  }
  const s = JSON.parse(exampleSchema('en'));
  s.properties.symbol.title = {};
  assert.equal(previewSchema(JSON.stringify(s)).issue, 'schemaFields');
  delete s.properties.symbol.title;
  delete s.properties.symbol.maxLength;
  assert.equal(previewSchema(JSON.stringify(s)).issue, 'schemaString');
});
test('a saved order restores editable properties, and the next submission uses the reordered JSON', () => {
  const stored = {
    type: 'object',
    additionalProperties: false,
    properties: {
      lang: { type: 'string', maxLength: 40 },
      symbol: { type: 'string', maxLength: 40 },
    },
    required: ['lang', 'symbol'],
    'x-boutlet-field-order': ['symbol', 'lang'],
  };
  const editable = JSON.parse(editableServiceSchema(stored));
  assert.deepEqual(Object.keys(editable.properties), ['symbol', 'lang']);
  assert.equal(Object.hasOwn(editable, 'x-boutlet-field-order'), false);
  assert.deepEqual(stored['x-boutlet-field-order'], ['symbol', 'lang']);
  const reordered = {
    ...editable,
    properties: { lang: editable.properties.lang, symbol: editable.properties.symbol },
  };
  const submission = previewSchema(JSON.stringify(reordered)).schema!;
  assert.deepEqual(Object.keys(submission.properties as object), ['lang', 'symbol']);
  assert.equal(Object.hasOwn(submission, 'x-boutlet-field-order'), false);
  for (const invalid of [
    ['symbol'],
    ['lang', 'lang'],
    ['symbol', 'missing'],
    'symbol',
    null,
  ]) {
    assert.equal(
      previewSchema(JSON.stringify({ ...stored, 'x-boutlet-field-order': invalid }))
        .issue,
      'schemaFields',
    );
  }
});

test('string input controls are accepted only for strings without choices', () => {
  const schema = JSON.parse(exampleSchema('en'));
  for (const control of ['input', 'textarea']) {
    schema.properties.symbol['x-boutlet-control'] = control;
    const result = previewSchema(JSON.stringify(schema));
    assert.deepEqual(result.schema, schema);
  }

  schema.properties.symbol['x-boutlet-control'] = 'unsupported';
  assert.equal(previewSchema(JSON.stringify(schema)).issue, 'schemaFields');
  delete schema.properties.symbol['x-boutlet-control'];

  schema.properties.period['x-boutlet-control'] = 'input';
  assert.equal(previewSchema(JSON.stringify(schema)).issue, 'schemaFields');
  delete schema.properties.period['x-boutlet-control'];

  schema.properties.count = { type: 'integer', 'x-boutlet-control': 'textarea' };
  assert.equal(previewSchema(JSON.stringify(schema)).issue, 'schemaFields');
});
test('price precision and matching trial quotas are validated before registering', () => {
  const withPrice = (amount: string) => ({
    ...product,
    prices: [{ assetId: registrationAssetId(bout), amount }],
  });
  assert.equal(validateProduct(product, choices), null);
  assert.equal(validateProduct(withPrice('0.0001'), choices), 'badPrice');
  assert.equal(validateProduct(withPrice('0.001'), choices), null);
  assert.equal(isRegistrationPriceInput('1.'), true);
  assert.equal(isRegistrationPriceInput('1.0001'), false);
  assert.equal(validateProduct({ ...product, trialUser: 1 }, choices), 'badTrial');
  assert.equal(
    validateProduct({ ...product, trialUser: 101, trialDaily: 200 }, choices),
    'badTrial',
  );
  assert.equal(validateProduct(product, { ...choices, wallets: [] }), 'missingPayout');
});
test('registration validates seller text limits from drafts without modifying their values', () => {
  const atLimit = {
    ...product,
    description: '가'.repeat(200),
    deliverables: '나'.repeat(500),
    postCompletionRefundPolicy: '🙂'.repeat(100),
  };
  assert.equal(validateProduct(atLimit, choices), null);
  assert.equal(
    validateProduct({ ...atLimit, description: atLimit.description + ' ' }, choices),
    'descriptionTooLong',
  );
  assert.equal(
    validateProduct({ ...atLimit, deliverables: atLimit.deliverables + '\n' }, choices),
    'deliverablesTooLong',
  );
  assert.equal(
    validateProduct(
      {
        ...atLimit,
        postCompletionRefundPolicy: atLimit.postCompletionRefundPolicy + '가',
      },
      choices,
    ),
    'refundPolicyTooLong',
  );
});
test('registration defaults to the primary wallet and remembers an eligible payout on edit', () => {
  const wallets = [
    { label: 'Secondary', value: '0xABC', isPrimary: false },
    { label: 'Primary', value: '0x123', isPrimary: true },
  ];
  assert.equal(defaultRegistrationWallet(wallets), '0x123');
  assert.equal(defaultRegistrationWallet(wallets, '0xabc'), '0xABC');
  assert.equal(defaultRegistrationWallet(wallets, '0x456'), '0x123');
  assert.equal(defaultRegistrationWallet([], '0x456'), '');
});
test('registration converts distinct assets exactly and loads draft prices before approval', () => {
  const second = {
    ...bout,
    tokenDecimals: 6,
    tokenSymbol: 'SECOND',
    tokenAddress: '0x3333333333333333333333333333333333333333',
  };
  const assets = [bout, second];
  const prices = [
    { assetId: registrationAssetId(bout), amount: '0.001' },
    { assetId: registrationAssetId(second), amount: '12.123' },
  ];
  assert.deepEqual(buildRegistrationPaymentOptions(prices, assets), [
    {
      chainId: bout.chainId,
      tokenAddress: bout.tokenAddress,
      priceAtomic: '1000000000000000',
    },
    {
      chainId: second.chainId,
      tokenAddress: second.tokenAddress,
      priceAtomic: '12123000',
    },
  ]);
  assert.equal(buildRegistrationPaymentOptions([prices[0], prices[0]], assets), null);
  const existing = {
    plans: [
      {
        ...bout,
        id: 'plan',
        kind: 'PER_RUN',
        refundWindowSeconds: 604800,
        includedUnits: '1',
        enabled: false,
        priceAtomic: '1234000000000000000',
      },
    ],
  } satisfies Pick<ServiceDto, 'plans'>;
  assert.deepEqual(initialRegistrationPrices(assets, existing), [
    { assetId: registrationAssetId(bout), amount: '1.234' },
  ]);
});
test('binding fields retain custom queries, runId mapping and optional cancel operation', () => {
  const fields = {
    origin: 'https://seller.example.com',
    execute: '/custom',
    status: '/status',
    audience: 'seller:report',
  };
  const extra = {
    operations: {
      status: { query: { job: { source: 'runId' } } },
      cancel: { pathTemplate: '/cancel/{runId}' },
    },
  };
  const binding = buildProvider(fields, extra);
  assert.deepEqual(readProvider(binding), { ...fields, workspaceDelivery: true });
  assert.equal(validateProvider(binding), null);
  assert.deepEqual(
    (binding.operations as Record<string, unknown>).cancel,
    extra.operations.cancel,
  );
  assert.deepEqual(binding.operations.status.query, extra.operations.status.query);
  assert.equal(validateProvider(buildProvider(fields)), 'badStatus');
  assert.equal(
    validateProvider(
      buildProvider({ ...fields, origin: 'https://seller.example.com?secret=x' }, extra),
    ),
    'badOrigin',
  );
});

test('new versions require workspace delivery even when copied from a legacy binding', () => {
  const fields = {
    origin: 'https://api.example.com',
    execute: '/start',
    status: '/runs/{runId}',
    audience: 'service:test',
  };
  assert.equal(buildProvider(fields).capabilities.workspaceDelivery, true);
  assert.equal(
    buildProvider({ ...fields, workspaceDelivery: false }).capabilities.workspaceDelivery,
    true,
  );
  assert.equal(readProvider({ capabilities: {} }).workspaceDelivery, undefined);
  const existing = {
    title: { ko: '서비스' },
    description: { ko: '설명' },
    i18n: {
      title: { ko: '서비스' },
      description: { ko: '설명' },
      sourceLocale: 'ko' as const,
      postCompletionRefundPolicy: { ko: '다른 결과물', en: 'Different delivery' },
    },
  };
  assert.deepEqual(
    serviceRegistrationText('서비스', '설명', 'ko', existing, '제공', '다른 결과물')
      .postCompletionRefundPolicy,
    existing.i18n.postCompletionRefundPolicy,
  );
  assert.equal(
    serviceRegistrationText('서비스', '설명', 'ko', existing, '제공', ' ')
      .postCompletionRefundPolicy,
    null,
  );
});
