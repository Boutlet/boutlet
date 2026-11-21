import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { UiLocaleProvider } from '~/lib/i18n';
import { exampleSchema } from '~/lib/paid-services/registration';

import { ServiceRegistration } from './service-registration';
import { ProductStep, ProviderStep, SchemaStep } from './service-registration-steps';

test('first step offers a verified wallet and a service pool, auto-issued slug, local draft and next step', () => {
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="ko">
      <ServiceRegistration
        draftOwnerId="viewer"
        choices={{
          wallets: [
            { label: '내 지갑', value: '0x1111111111111111111111111111111111111111' },
          ],
        }}
        onSaved={() => assert.fail('Opening a draft must not save it')}
      />
    </UiLocaleProvider>,
  );
  assert.equal((html.match(/role="combobox"/g) ?? []).length, 3);
  assert.match(html, />공개</);
  assert.match(html, />나만</);
  assert.match(html, /내 지갑/);
  assert.match(html, /전용 큐레이션 풀/);
  assert.doesNotMatch(html, /기준 포스트|포스트 ID/);
  assert.match(html, /자동으로 발급/);
  assert.doesNotMatch(html, /id="service-slug"/);
  assert.match(html, />이 탭에 임시 저장</);
  assert.match(html, />다음</);
});
test('later versions show the original service pool wallet as read-only', () => {
  const wallet = '0x1111111111111111111111111111111111111111';
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <ProductStep
        locale="en"
        choices={{ wallets: [] }}
        lockedWallet={wallet}
        data={{
          title: 'Service',
          description: '',
          price: '1',
          wallet,
          visibility: 'PUBLIC',
          embed: 'OWNER_ONLY',
          trialUser: 0,
          trialDaily: 0,
        }}
        set={() => {}}
      />
    </UiLocaleProvider>,
  );
  assert.match(
    html,
    /<input[^>]*readOnly=""[^>]*value="0x1111111111111111111111111111111111111111"/,
  );
  assert.doesNotMatch(html, /Curation anchor post/);
});
test('schema preview renders the same interactive buyer controls and reports invalid schema without crashing', () => {
  for (const [schema, expected] of [
    [exampleSchema('ko'), '분석 종목'],
    ['{"type":', 'JSON 문법'],
  ]) {
    const html = renderToStaticMarkup(
      <UiLocaleProvider language="ko">
        <SchemaStep locale="ko" text={schema} set={() => {}} />
      </UiLocaleProvider>,
    );
    assert.match(html, new RegExp(expected));
    if (schema === exampleSchema('ko')) assert.match(html, /role="combobox"/);
  }
});
test('seller API step provides editable endpoint fields, detailed help and a Markdown result example', () => {
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="ko">
      <ProviderStep
        locale="ko"
        fields={{ origin: '', execute: '/jobs', status: '/jobs/{runId}', audience: '' }}
        set={() => {}}
        advanced={false}
        advancedText=""
        setAdvanced={() => {}}
        applyAdvanced={() => {}}
      />
    </UiLocaleProvider>,
  );
  assert.match(html, /판매자 API 연결 가이드/);
  assert.match(html, /상태·결과 조회 경로/);
  assert.match(html, /boutlet-service-result\/v1/);
});
