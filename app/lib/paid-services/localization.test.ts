import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getServiceContent } from './localization';
import type { ServiceDto } from './types';

const service = {
  title: { ko: '시장 리포트', en: 'Market report' },
  description: { ko: '시장 분석 서비스' },
  i18n: {
    title: { ko: '시장 리포트', en: 'Market report' },
    description: { ko: '시장 분석 서비스' },
    deliverables: { ko: '표\n리포트', en: 'Table\nReport' },
    sourceLocale: 'ko',
  },
  inputFieldTranslations: {
    en: { symbol: { title: 'Asset symbol', description: 'Enter BTC or ETH.' } },
  },
} satisfies Pick<ServiceDto, 'title' | 'description' | 'i18n' | 'inputFieldTranslations'>;

test('paid service prefers the requested language and falls back per field to the source', () => {
  assert.deepEqual(getServiceContent(service, 'en-GB'), {
    sourceLocale: 'ko',
    hasTranslation: true,
    title: 'Market report',
    description: '시장 분석 서비스',
    deliverables: 'Table\nReport',
    inputFields: service.inputFieldTranslations.en,
  });
  assert.deepEqual(getServiceContent(service, 'ja'), {
    sourceLocale: 'ko',
    hasTranslation: false,
    title: '시장 리포트',
    description: '시장 분석 서비스',
    deliverables: '표\n리포트',
    inputFields: undefined,
  });
});

test('the original view retains the translation control but uses the seller copy', () => {
  assert.deepEqual(getServiceContent(service, 'en', true), {
    sourceLocale: 'ko',
    hasTranslation: true,
    title: '시장 리포트',
    description: '시장 분석 서비스',
    deliverables: '표\n리포트',
    inputFields: undefined,
  });
  assert.equal(getServiceContent(service, 'ko').hasTranslation, false);
  assert.equal(getServiceContent({ ...service, i18n: null }, 'en').hasTranslation, false);
});

test('a translated introduction can be shown even when the rest of the service is already in the viewer language', () => {
  const mixed = {
    ...service,
    introduction: {
      structure: {
        version: 1,
        blocks: [
          {
            id: 'introduction',
            type: 'paragraph',
            content: [{ type: 'text', text: 'Market report' }],
          },
        ],
      },
      sourceLocale: 'en',
      contentHash: 'intro',
      i18nByBlockId: { introduction: { content: { ko: '시장 분석' } } },
      assets: {},
    },
  } satisfies Parameters<typeof getServiceContent>[0];

  const content = getServiceContent(mixed, 'ko');
  assert.equal(content.hasTranslation, true);
  assert.equal(content.sourceLocale, 'en');
  assert.equal(getServiceContent(mixed, 'ko', true).title, service.title.ko);
});
