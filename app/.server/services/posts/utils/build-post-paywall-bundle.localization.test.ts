import assert from 'node:assert/strict';
import test from 'node:test';

import { Prisma } from '@prisma/client';

import {
  buildLockedPaywallsByKey,
  buildLockedPaywallsByPostIdFromPaywalls,
  buildPaywallsByKey,
  collectAllFileIdsFromPost,
  filterAccessiblePaywallsForPost,
} from './build-post-paywall-bundle';
import { maskPremiumPostDocumentIfLocked } from './paywall-free-unlock';

type Post = NonNullable<Parameters<typeof filterAccessiblePaywallsForPost>[0]>;
type Paywall = NonNullable<Post['paywalls']>[number];
const createdAt = new Date('2026-01-01T00:00:00Z');
const mapFor = (text: string) => ({
  shared: { content: { en: text, ja: `${text} ja` } },
});
const structureFor = (text: string) => ({
  version: 1,
  blocks: [{ id: 'shared', type: 'paragraph', content: [{ type: 'text', text }] }],
});

function paywall(key: string, overrides: Partial<Paywall> = {}): Paywall {
  return {
    id: `paywall-${key}`,
    postId: 'post',
    key,
    scope: 'BLOCK',
    title: 'Paywall',
    description: null,
    preview: null,
    thumbnailFileId: null,
    structure: structureFor(`Source ${key}`),
    i18nByBlockId: mapFor(`Translation ${key}`),
    markdown: `Source ${key}`,
    contentHash: `hash-${key}`,
    limitedSaleEnabled: false,
    maxSupply: null,
    saleEndsAt: null,
    reserveSeconds: null,
    freeUnlockEnabled: true,
    freeUnlockDelaySec: 1,
    freeUnlockAt: new Date('2000-01-01T00:00:00Z'),
    status: 'ACTIVE',
    blockCount: 1,
    purchaseCount: 0,
    lastPurchasedAt: null,
    createdAt,
    updatedAt: createdAt,
    options: [],
    accesses: [],
    ...overrides,
  };
}
function fixture(): Post {
  return {
    id: 'post',
    authorId: 'author',
    document: { structure: structureFor('Public post body') },
    paywalls: [
      paywall('free-a'),
      paywall('free-b'),
      paywall('paid', {
        freeUnlockEnabled: false,
        freeUnlockAt: null,
        structure: structureFor('PRIVATE_PAID_BODY'),
        i18nByBlockId: mapFor('PRIVATE_PAID_TRANSLATION'),
        markdown: 'PRIVATE_PAID_MARKDOWN',
      }),
    ],
  };
}

test('accessible paywall bundles retain each paywall localization map, including overlapping block IDs', () => {
  const post = fixture();
  const accessible = filterAccessiblePaywallsForPost(post);
  const bundle = buildPaywallsByKey(accessible);
  assert.deepEqual(Object.keys(bundle), ['free-a', 'free-b']);
  assert.deepEqual(bundle['free-a'].i18nByBlockId, mapFor('Translation free-a'));
  assert.deepEqual(bundle['free-b'].i18nByBlockId, mapFor('Translation free-b'));
  assert.deepEqual(bundle['free-a'].structure, post.paywalls?.[0].structure);
  assert.notDeepEqual(bundle['free-a'].i18nByBlockId, bundle['free-b'].i18nByBlockId);
});

test('anonymous bundles exclude locked bodies and localization maps while retaining only locked preview metadata', () => {
  const original = fixture();
  const accessible = filterAccessiblePaywallsForPost(original);
  assert.deepEqual(
    accessible?.paywalls?.map((item) => item.key),
    ['free-a', 'free-b'],
  );
  const bundle = buildPaywallsByKey(accessible);
  const locked = buildLockedPaywallsByKey({
    originalPost: original,
    accessiblePost: accessible,
  });
  assert.deepEqual(Object.keys(locked), ['paid']);
  for (const field of ['structure', 'i18nByBlockId', 'markdown', 'contentHash']) {
    assert.equal(Object.hasOwn(locked.paid, field), false, field);
  }
  assert.doesNotMatch(JSON.stringify({ bundle, locked }), /PRIVATE_PAID_/);
  assert.equal(
    original.paywalls?.length,
    3,
    'access filtering must not mutate the source',
  );
});

test('legacy accessible rows without localization maps remain supported', () => {
  const row = paywall('legacy');
  delete row.i18nByBlockId;
  const bundle = buildPaywallsByKey({ id: 'post', paywalls: [row] });
  assert.equal(bundle.legacy.i18nByBlockId, null);
  assert.deepEqual(bundle.legacy.structure, row.structure);
});

test('private body translations follow author and grant access while job metadata remains private', () => {
  const row = paywall('paid', {
    freeUnlockEnabled: false,
    freeUnlockAt: null,
    i18nByBlockId: {
      ...mapFor('PRIVATE_TRANSLATED_BODY'),
      __bodyLocalization: {
        version: 1,
        status: 'SUCCEEDED',
        contentHash: 'hash-paid',
        sourceLanguage: 'ko',
        leaseToken: 'PRIVATE_WORKER_LEASE',
      },
      removed: { content: { en: 'REMOVED_PRIVATE_BLOCK' } },
    },
    accesses: [
      {
        userId: 'buyer',
        isActive: true,
        grantType: 'PURCHASE',
        revokedAt: null,
        expiresAt: null,
        purchase: null,
      },
    ],
  });
  const post = { id: 'post', authorId: 'author', lang: 'KO', paywalls: [row] };
  for (const viewer of ['author', 'buyer']) {
    const accessible = filterAccessiblePaywallsForPost(post, viewer);
    const bundle = buildPaywallsByKey(accessible);
    assert.deepEqual(bundle.paid.i18nByBlockId, mapFor('PRIVATE_TRANSLATED_BODY'));
    assert.doesNotMatch(
      JSON.stringify(bundle),
      /PRIVATE_WORKER_LEASE|__bodyLocalization|REMOVED_PRIVATE_BLOCK/,
    );
  }
  for (const grant of [
    { isActive: false },
    { revokedAt: createdAt },
    { expiresAt: createdAt },
  ]) {
    const restricted = {
      ...post,
      paywalls: [{ ...row, accesses: [{ ...row.accesses[0], ...grant }] }],
    };
    const accessible = filterAccessiblePaywallsForPost(restricted, 'buyer');
    const response = {
      paywalls: buildPaywallsByKey(accessible),
      locked: buildLockedPaywallsByKey({
        originalPost: restricted,
        accessiblePost: accessible,
      }),
    };
    assert.doesNotMatch(
      JSON.stringify(response),
      /PRIVATE_TRANSLATED_BODY|PRIVATE_WORKER_LEASE|REMOVED_PRIVATE_BLOCK/,
    );
  }
  for (const viewer of [undefined, 'other']) {
    const accessible = filterAccessiblePaywallsForPost(post, viewer);
    assert.deepEqual(buildPaywallsByKey(accessible), {});
    assert.doesNotMatch(
      JSON.stringify(
        buildLockedPaywallsByKey({ originalPost: post, accessiblePost: accessible }),
      ),
      /PRIVATE_TRANSLATED_BODY|PRIVATE_WORKER_LEASE|REMOVED_PRIVATE_BLOCK/,
    );
  }
});

test('an authorized body uses the original when its translation source or job state is stale', () => {
  for (const metadata of [
    { contentHash: 'old-hash', sourceLanguage: 'ko', status: 'SUCCEEDED' },
    { contentHash: 'hash-paid', sourceLanguage: 'en', status: 'SUCCEEDED' },
    { contentHash: 'hash-paid', sourceLanguage: 'ko', status: 'RUNNING' },
  ]) {
    const row = paywall('paid', {
      i18nByBlockId: {
        ...mapFor('STALE_PRIVATE_TRANSLATION'),
        __bodyLocalization: { version: 1, ...metadata },
      },
    });
    const post = { id: 'post', lang: 'KO', paywalls: [row] };
    const bundle = buildPaywallsByKey(filterAccessiblePaywallsForPost(post));
    assert.deepEqual(bundle.paid.structure, row.structure);
    assert.equal(bundle.paid.i18nByBlockId, null);
    assert.doesNotMatch(
      JSON.stringify(bundle),
      /STALE_PRIVATE_TRANSLATION|__bodyLocalization/,
    );
  }
});

test('reader paywall bundles project current public text and exclude translation job state and locked content', async () => {
  const original = fixture();
  original.lang = 'KO';
  const [free, , paid] = original.paywalls!;
  for (const row of [free, paid]) {
    row.title = '유료 구간';
    row.description = '수정한 설명';
    row.extra = {
      privateJob: 'PRIVATE_TRANSLATION_LEASE',
      publicI18n: {
        version: 1,
        sourceLanguage: 'ko',
        title: {
          source: row.title,
          translations: { en: 'Paid section', ja: '有料区間' },
        },
        description: { source: '이전 설명', translations: { en: 'STALE_DESCRIPTION' } },
      },
    };
  }
  const accessible = filterAccessiblePaywallsForPost(original);
  const unlocked = buildPaywallsByKey(accessible);
  const locked = await buildLockedPaywallsByPostIdFromPaywalls([
    { ...paid, post: { lang: 'KO' } },
  ]);
  const publicI18n = { title: { en: 'Paid section', ja: '有料区間' } };
  assert.deepEqual(unlocked[free.key].publicI18n, publicI18n);
  assert.deepEqual(locked.post[paid.key].publicI18n, publicI18n);
  assert.doesNotMatch(
    JSON.stringify({ accessible, unlocked, locked }),
    /PRIVATE_|STALE_/,
  );
  assert.ok(free.extra, 'projection must not mutate the original paywall');
});

test('1000 BOUT atomic Decimal stays a full integer and inactive revisions stay hidden', () => {
  const active = {
    id: 'bout-v2',
    paywallId: 'paywall-paid',
    label: 'BOUT',
    network: 'giwa-sepolia',
    caip: 'eip155:91342',
    chainId: 91342,
    tokenSymbol: 'BOUT',
    tokenAddress: `0x${'1'.repeat(40)}`,
    tokenDecimals: 18,
    priceDisplay: '1000',
    priceAtomic: new Prisma.Decimal('1000000000000000000000'),
    payTo: `0x${'2'.repeat(40)}`,
    router: `0x${'2'.repeat(40)}`,
    beneficiary: `0x${'3'.repeat(40)}`,
    routerVersion: 2,
    settlementMethod: 'x402',
    isActive: true,
    isDefault: true,
  };
  const old = { ...active, id: 'bout-v1', priceDisplay: '900', isActive: false };
  const row = paywall('paid', {
    freeUnlockEnabled: false,
    freeUnlockAt: null,
    options: [old, active],
  });
  const legacy = paywall('legacy', {
    freeUnlockEnabled: false,
    freeUnlockAt: null,
    options: [
      { ...active, id: 'legacy-option', paywallId: 'paywall-legacy', routerVersion: 1 },
    ],
    accesses: [
      {
        userId: 'buyer',
        grantType: 'PURCHASE',
        isActive: true,
        expiresAt: null,
        revokedAt: null,
        purchase: null,
      },
    ],
  });
  const post = { id: 'post', authorId: 'author', paywalls: [row, legacy] };
  const expected = '1000000000000000000000';
  assert.deepEqual(
    buildPaywallsByKey(post).paid.options.map((option) => option.id),
    ['bout-v2'],
  );
  assert.equal(buildPaywallsByKey(post).paid.options[0].priceAtomic, expected);
  const locked = buildLockedPaywallsByKey({ originalPost: post, accessiblePost: null });
  assert.equal(locked.paid.options[0].priceAtomic, expected);
  assert.deepEqual(locked.legacy.options, []);
  for (const viewer of ['buyer', 'author']) {
    const accessible = filterAccessiblePaywallsForPost(post, viewer);
    const bundle = buildPaywallsByKey(accessible);
    assert.deepEqual(bundle.legacy.structure, legacy.structure);
    assert.equal(bundle.legacy.options[0].routerVersion, 1);
    assert.equal(
      buildLockedPaywallsByKey({ originalPost: post, accessiblePost: accessible }).legacy,
      undefined,
    );
  }
});

test('legacy preview caches are whitelisted before locked and accessible bundle serialization', () => {
  const row = paywall('legacy', {
    preview: {
      version: 1,
      totalTextLength: 999,
      structure: 'PRIVATE_BODY',
      items: [
        { type: 'text', blockType: 'heading', textLength: 80, text: 'PRIVATE_HEADING' },
        {
          type: 'image',
          fileId: 'PRIVATE_FILE_ID',
          blurhash: 'PRIVATE_HASH',
          url: 'https://private.invalid/image',
        },
      ],
    },
  });
  const post = { id: 'post', paywalls: [row] };
  const locked = buildLockedPaywallsByKey({ originalPost: post, accessiblePost: null });
  const draft = buildPaywallsByKey(post);
  assert.deepEqual(locked.legacy.preview?.items, [
    { type: 'heading', size: 1 },
    { type: 'media', size: 2 },
  ]);
  assert.deepEqual(draft.legacy.preview, locked.legacy.preview);
  assert.doesNotMatch(JSON.stringify(locked), /PRIVATE_|private\.invalid/);
  assert.doesNotMatch(JSON.stringify(draft.legacy.preview), /PRIVATE_|private\.invalid/);
});

test('locked whole-post payloads keep the authored purchase card and hide derived body and cover', () => {
  const post = {
    ...fixture(),
    lang: 'en',
    accessMode: 'PREMIUM',
    title: 'Title',
    previewText: 'PRIVATE_BODY_PREVIEW',
    contentText: 'PRIVATE_CONTENT',
    i18n: {
      title: { ko: '공개 제목' },
      previewText: { ko: 'PRIVATE_TRANSLATION' },
    },
    thumbnailFile: { renderCache: 'PRIVATE_COVER' },
    thumbnailFileId: 'private-cover',
    paywalls: [
      // Fail closed for old mixed rows too. Access to a block doesn't unlock its parent.
      paywall('other', { structure: structureFor('PRIVATE_MIXED_BLOCK') }),
      paywall('whole', {
        scope: 'POST',
        description: 'Authored teaser',
        thumbnailFileId: 'public-cover',
        freeUnlockEnabled: false,
        freeUnlockAt: null,
        accesses: [
          {
            userId: 'buyer',
            grantType: 'PURCHASE',
            isActive: true,
            expiresAt: null,
            revokedAt: null,
            purchase: null,
          },
        ],
      }),
    ],
  };
  for (const viewer of [undefined, 'non-buyer']) {
    const unlocked = filterAccessiblePaywallsForPost(post, viewer);
    const projected = maskPremiumPostDocumentIfLocked({
      ...post,
      paywalls: unlocked?.paywalls,
    });
    assert.equal(projected.document, null);
    assert.equal(projected.previewText, null);
    assert.equal(projected.contentText, null);
    assert.equal(projected.thumbnailFile, null);
    assert.deepEqual(projected.i18n, { title: { ko: '공개 제목' } });
    assert.deepEqual(collectAllFileIdsFromPost(projected), []);
    const card = buildLockedPaywallsByKey({
      originalPost: post,
      accessiblePost: projected,
    }).whole;
    assert.equal(card.description, 'Authored teaser');
    assert.equal(card.thumbnailFileId, 'public-cover');
    assert.doesNotMatch(JSON.stringify({ projected, card }), /PRIVATE_/);
  }
  for (const viewer of ['author', 'buyer']) {
    const unlocked = filterAccessiblePaywallsForPost(post, viewer);
    const visible = { ...post, paywalls: unlocked?.paywalls };
    assert.equal(maskPremiumPostDocumentIfLocked(visible), visible);
  }
});
