import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router';

import { UiLocaleProvider } from '~/lib/i18n';
import { exampleSchema, registrationAssetId } from '~/lib/paid-services/registration';
import type { SellerExecutionAuth } from '~/lib/paid-services/types';

import { ServiceRegistration } from './service-registration';
import { ProductStep, ProviderStep, SchemaStep } from './service-registration-steps';

const wallet = '0x57e31b6889149f20737d3924a9fd802bcbfd09b6';
const bout = {
  chainId: 91342,
  tokenAddress: '0x2222222222222222222222222222222222222222',
  tokenSymbol: 'BOUT',
  tokenDecimals: 18,
  networkName: 'GIWA Sepolia',
};
const product = {
  title: 'Service',
  description: '',
  deliverables: '',
  prices: [{ assetId: registrationAssetId(bout), amount: '1' }],
  wallet,
  visibility: 'PUBLIC',
  embed: 'OWNER_ONLY',
  trialUser: 0,
  trialDaily: 0,
} as const;

test('first step offers source text, asset pricing, the primary wallet and saved draft controls', () => {
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <UiLocaleProvider language="ko">
          <ServiceRegistration
            draftOwnerId="viewer"
            initialDraft={{
              revision: 1,
              updatedAt: '2026-11-22T00:00:00.000Z',
              data: {
                sourceLocale: 'ko',
                product,
                thumbnail: null,
                provider: { origin: '', execute: '', status: '', audience: '' },
                schema: exampleSchema('ko'),
                base: {},
                advanced: false,
                advancedText: '',
                step: 0,
              },
            }}
            walletPath="/@jin/accounts"
            choices={{
              paymentAssets: [bout],
              wallets: [
                {
                  label: '보조 지갑',
                  value: '0x1111111111111111111111111111111111111111',
                  isPrimary: false,
                },
                { label: '내 지갑', value: wallet, isPrimary: true },
              ],
            }}
            onSaved={() => assert.fail('Opening a draft must not save it')}
          />
        </UiLocaleProvider>
      ),
    },
  ]);
  const html = renderToStaticMarkup(<RouterProvider router={router} />);
  assert.equal((html.match(/role="combobox"/g) ?? []).length, 5);
  assert.doesNotMatch(html, /role="tab"/);
  assert.match(html, /서비스 이름/);
  assert.match(html, /서비스 소개/);
  assert.match(html, /placeholder="서비스 이름을 입력해 주세요"/);
  assert.match(html, /placeholder="서비스를 간단히 소개해 주세요"/);
  assert.match(html, /권한 설정<\/h2><button[^>]+aria-label="권한 설정"/);
  assert.doesNotMatch(html, /aria-label="포스트 삽입 권한 안내"/);
  assert.doesNotMatch(html, /승인된 서비스를 포스트 에디터에서/);
  assert.match(html, />공개</);
  assert.match(html, />나만</);
  assert.match(html, /내 지갑/);
  assert.match(html, /기본 지갑/);
  assert.match(html, /0x57e31b…fd09b6/);
  assert.match(html, /정산 받을 지갑/);
  const serviceInfo = html.match(
    /<section\b[^>]*><header><h2[^>]*>서비스 정보.*?<\/section>/s,
  )?.[0];
  assert.ok(serviceInfo);
  assert.match(serviceInfo, /서비스 간단 소개/);
  assert.match(serviceInfo, /결과물 안내/);
  assert.match(serviceInfo, /판매자 환불 기준 · 선택/);
  assert.match(
    serviceInfo,
    /결과물 완성 후 어떤 경우에 환불할 수 있는지 설명해 주세요. \(선택\)/,
  );
  assert.equal((serviceInfo.match(/<textarea[^>]*maxLength="200"/g) ?? []).length, 2);
  assert.match(serviceInfo, /<textarea[^>]*maxLength="500"/);
  assert.equal((serviceInfo.match(/\(0\/200\)/g) ?? []).length, 2);
  assert.match(serviceInfo, /\(0\/500\)/);
  assert.doesNotMatch(
    serviceInfo,
    /구매자가 받을 결과물|워크스페이스에 결과물 납품|판매자 API가 요청을 영구 저장/,
  );
  assert.doesNotMatch(serviceInfo, /type="checkbox"/);
  assert.match(serviceInfo, /작업 기한/);
  assert.doesNotMatch(serviceInfo, /미리보기 · 결제 후/);
  assert.match(
    serviceInfo,
    /서비스 간단 소개<\/label><span[^>]*>\(0\/200\)<\/span><\/div><textarea/,
  );
  assert.match(serviceInfo, /<label[^>]*class="sr-only"[^>]*>단위<\/label>/);
  assert.match(serviceInfo, /<label[^>]*class="sr-only"[^>]*>기간<\/label>/);
  assert.match(serviceInfo, /결제 후 1일 이내.*?최대 7일.*?결제 금액이 자동으로 환불/s);
  assert.match(
    serviceInfo,
    /data-slot="number-field-input"[^>]*value="1"|value="1"[^>]*data-slot="number-field-input"/,
  );
  assert.doesNotMatch(serviceInfo, /data-slot="number-field-(decrement|increment)"/);
  assert.match(
    serviceInfo,
    /placeholder="한 번 이용하면 받을 결과물[^"]*\n예\) 마크다운 시장 분석 리포트 1편/,
  );
  assert.doesNotMatch(serviceInfo, /공개 범위/);
  assert.match(html, /권한 설정<\/h2>.*?공개 범위.*?포스트 삽입 권한/);
  assert.match(
    html,
    /서비스 정보<\/li>.*?서비스 소개<\/li>.*?구매자 입력<\/li>.*?API 연결<\/li>/,
  );
  assert.doesNotMatch(serviceInfo, /결제 수단|정산 설정|무료 체험 설정/);
  assert.match(
    html,
    /<section\b[^>]*aria-labelledby="[^"]*-payment"[^>]*>.*?결제 수단.*?<\/section><section\b[^>]*aria-labelledby="[^"]*-payout"[^>]*>.*?정산 설정.*?<\/section><section\b[^>]*aria-labelledby="[^"]*-trial"[^>]*>.*?무료 체험 설정/,
  );
  assert.match(html, /소수점 3자리/);
  assert.match(html, /GIWA Sepolia/);
  assert.doesNotMatch(html, /data-slot="accordion-trigger"/);
  assert.match(html, /전용 큐레이션 풀/);
  assert.match(html, /aria-label="정산 설정"/);
  assert.doesNotMatch(html, /구매자가 결제하면|환불 신청 기간이 지나면/);
  assert.doesNotMatch(html, /기준 포스트|포스트 ID|서비스 식별자|정산 받을 인증 지갑/);
  assert.doesNotMatch(html, /이 탭에 임시 저장/);
  assert.match(html, /초안 저장됨/);
  assert.match(html, />삭제</);
  assert.match(html, />다음</);
});
test('later versions show the original service pool wallet as read-only', () => {
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <ProductStep
        locale="en"
        walletPath="/@jin/accounts"
        choices={{
          wallets: [{ value: wallet, label: null, isPrimary: true }],
          paymentAssets: [bout],
        }}
        lockedWallet={wallet}
        data={{ ...product, prices: [...product.prices] }}
        set={() => {}}
      />
    </UiLocaleProvider>,
  );
  assert.match(html, /0x57e31b…fd09b6/);
  assert.equal((html.match(/role="combobox"/g) ?? []).length, 4);
  assert.doesNotMatch(html, /Curation anchor post/);
});
test('restored fields display saved text and both trial limits share a section guide', () => {
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="ko">
      <ProductStep
        locale="ko"
        walletPath="/@jin/accounts"
        choices={{
          wallets: [{ value: wallet, label: null, isPrimary: true }],
          paymentAssets: [bout],
        }}
        data={{
          ...product,
          title: '市場レポート',
          description: '相場を調べる',
          trialUser: 2,
          trialDaily: 10,
          deliveryDeadlineSeconds: 142 * 60,
          prices: [...product.prices],
        }}
        set={() => {}}
      />
    </UiLocaleProvider>,
  );
  assert.match(html, /value="市場レポート"/);
  assert.match(html, /相場を調べる/);
  assert.match(html, /\(6\/200\)/);
  assert.match(html, /결제 후 142분 이내/);
  assert.match(
    html,
    /data-slot="number-field-input"[^>]*value="142"|value="142"[^>]*data-slot="number-field-input"/,
  );
  assert.match(html, /무료 체험 설정<\/h2><button[^>]+aria-label="무료 체험 설정"/);
  assert.doesNotMatch(
    html,
    /aria-label="(?:계정당 무료 체험 횟수|일일 최대 무료 체험 횟수)"/,
  );
});
test('the seller form inherits the selected version deadline until the seller edits it', () => {
  const render = (savedSeconds?: number) => {
    const router = createMemoryRouter([
      {
        path: '/',
        element: (
          <UiLocaleProvider language="ko">
            <ServiceRegistration
              configuration={{
                sellerAddress: wallet,
                providerBinding: {},
                executionPolicy: {
                  deliveryProtocol: 'workspace-v2',
                  deliveryDeadlineSeconds: 300,
                },
              }}
              initialDraft={
                savedSeconds === undefined
                  ? undefined
                  : {
                      revision: 1,
                      updatedAt: '2026-11-26T08:00:00.000Z',
                      data: {
                        sourceLocale: 'ko',
                        product: { ...product, deliveryDeadlineSeconds: savedSeconds },
                        provider: { origin: '', execute: '', status: '', audience: '' },
                        schema: exampleSchema('ko'),
                        base: {},
                        advanced: false,
                        advancedText: '',
                        step: 0,
                      },
                    }
              }
              choices={{ wallets: [], paymentAssets: [bout] }}
              walletPath="/@jin/accounts"
              onSaved={() => assert.fail('Opening the form must not save a version')}
            />
          </UiLocaleProvider>
        ),
      },
    ]);
    return renderToStaticMarkup(<RouterProvider router={router} />);
  };
  assert.match(render(), /결제 후 5분 이내/);
  assert.match(render(900), /결제 후 15분 이내/);
});
test('registration with no eligible wallet links to the seller’s wallet settings', () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <UiLocaleProvider language="ko">
        <ProductStep
          locale="ko"
          walletPath="/@jin/accounts"
          choices={{ wallets: [], paymentAssets: [bout] }}
          data={{ ...product, wallet: '', prices: [...product.prices] }}
          set={() => {}}
        />
      </UiLocaleProvider>
    </MemoryRouter>,
  );
  assert.match(html, /지갑을 등록하고 본인 인증/);
  assert.match(html, /href="\/@jin\/accounts"/);
});
test('schema preview renders the same interactive buyer controls and reports invalid schema without crashing', () => {
  for (const [schema, expected] of [
    [exampleSchema('ko'), '분석 종목'],
    ['{"type":', 'JSON 문법을 확인해 주세요.'],
    ['{"type":"object","additionalProperties":true}', '필드 이름, 자료형'],
  ]) {
    const html = renderToStaticMarkup(
      <UiLocaleProvider language="ko">
        <SchemaStep locale="ko" text={schema} set={() => {}} />
      </UiLocaleProvider>,
    );
    assert.match(html, new RegExp(expected));
    assert.match(html, /data-slot="dialog-trigger"/);
    assert.match(html, /aria-label="입력 스키마 작성 가이드"/);
    assert.match(html, />예시로 초기화</);
    const preview = html.slice(html.indexOf('구매자 입력 양식 미리보기'));
    const hintIndex = preview.indexOf('입력 JSON Schema로 정의한 양식이');
    const contentIndex = preview.indexOf(
      schema === exampleSchema('ko') ? '분석 종목' : '입력 JSON Schema가 올바르지 않아요',
    );
    assert.ok(hintIndex >= 0 && hintIndex < contentIndex);
    if (schema === exampleSchema('ko')) {
      assert.match(html, /role="combobox"/);
      assert.doesNotMatch(html, /aria-invalid="true"|입력 JSON Schema가 올바르지 않아요/);
    } else {
      const editorError = html.match(/<p id="([^"]+)" role="alert"[^>]*>/);
      assert.ok(editorError);
      assert.ok(html.includes(`aria-describedby="${editorError[1]}"`));
      assert.match(html, /aria-invalid="true"/);
      assert.ok(html.indexOf(editorError[0]) < html.indexOf('>예시로 초기화<'));
      assert.doesNotMatch(preview, /role="alert"|text-danger/);
      assert.match(
        preview,
        /<p class="[^"]*text-muted-foreground[^"]*">입력 JSON Schema가 올바르지 않아요\.<\/p>/,
      );
    }
  }
});
test('the seller preview uses the draft’s properties order even when required lists every key in reverse', () => {
  const text = JSON.stringify({
    type: 'object',
    additionalProperties: false,
    properties: {
      symbol: { title: 'Asset', type: 'string', maxLength: 40 },
      lang: { title: 'Language', type: 'string', maxLength: 40 },
    },
    required: ['lang', 'symbol'],
  });
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <SchemaStep locale="en" text={text} set={() => {}} />
    </UiLocaleProvider>,
  );
  assert.match(
    html.slice(html.indexOf('data-service-input')),
    />Asset \*<.*?>Language \*</s,
  );
});

test('schema preview selects string controls by length unless explicitly configured', () => {
  const text = JSON.stringify({
    type: 'object',
    additionalProperties: false,
    properties: {
      short: { type: 'string', title: 'Short', minLength: 2, maxLength: 120 },
      long: { type: 'string', title: 'Long', maxLength: 121 },
      forceMultiline: {
        type: 'string',
        title: 'Explicit multiline',
        maxLength: 40,
        'x-boutlet-control': 'textarea',
      },
      forceSingleLine: {
        type: 'string',
        title: 'Explicit single line',
        maxLength: 400,
        'x-boutlet-control': 'input',
      },
      select: { type: 'string', title: 'Choice', maxLength: 3, enum: ['7d', '30d'] },
    },
    required: ['short'],
  });
  const html = renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <SchemaStep locale="en" text={text} set={() => {}} />
    </UiLocaleProvider>,
  );

  const short = html.match(/>Short \*<input\b[^>]*>/)?.[0];
  assert.ok(short);
  assert.match(short, /type="text"/);
  assert.match(short, /minLength="2"/);
  assert.match(short, /maxLength="120"/);
  assert.match(short, /required=""/);
  assert.match(html, />Long<textarea\b/);
  assert.match(html, />Explicit multiline<textarea\b/);
  assert.match(html, />Explicit single line<input\b[^>]*type="text"/);
  assert.match(html, /role="combobox"/);
});
test('seller API step provides editable endpoint fields, detailed help and a Markdown result example', () => {
  const render = (executionAuth: SellerExecutionAuth | null) =>
    renderToStaticMarkup(
      <UiLocaleProvider language="ko">
        <ProviderStep
          locale="ko"
          fields={{ origin: '', execute: '/jobs', status: '/jobs/{runId}', audience: '' }}
          executionAuth={executionAuth}
          set={() => {}}
        />
      </UiLocaleProvider>,
    );
  const html = render({
    kid: 'test-execution-key',
    publicKey: '-----BEGIN PUBLIC KEY-----\nfixture\n-----END PUBLIC KEY-----\n',
  });
  assert.match(
    html,
    /data-slot="dialog-trigger"[^>]*aria-label="판매자 API 연결 가이드"|aria-label="판매자 API 연결 가이드"[^>]*data-slot="dialog-trigger"/,
  );
  assert.doesNotMatch(html, /data-slot="popover-trigger"/);
  assert.match(html, /상태 조회 경로/);
  assert.doesNotMatch(html, /고급 연결 JSON|<details/);
  assert.doesNotMatch(html, /data-slot="accordion-trigger"/);
  assert.match(html, /<h3[^>]*>워크스페이스 초안 예시<\/h3><figure/);
  assert.match(html, /&quot;markdown&quot;: &quot;# BTC 주간 마켓 브리프/);
  assert.match(html, /## 한눈에 보기/);
  assert.match(html, /판매자 API[\s\S]*키 ID \(KID\)[\s\S]*test-execution-key/);
  assert.match(html, /-----BEGIN PUBLIC KEY-----\nfixture\n-----END PUBLIC KEY-----/);
  assert.equal((html.match(/aria-label="코드 복사"/g) ?? []).length, 3);
  assert.doesNotMatch(html, /aria-label="(?:KID|공개 키) 복사"/);
  assert.match(html, /data-slot="dialog-trigger"[^>]*>JWT 인증 구현 예시<\/button>/);
  const withoutAuth = render(null);
  assert.match(withoutAuth, /Boutlet KID와 공개 키를 불러오지 못했어요/);
  assert.match(withoutAuth, /JWT 인증 구현 예시/);
  assert.equal((withoutAuth.match(/aria-label="코드 복사"/g) ?? []).length, 1);
});
