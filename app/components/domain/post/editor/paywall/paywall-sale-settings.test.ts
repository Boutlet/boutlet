import assert from 'node:assert/strict';
import { test } from 'node:test';

import { type ComponentProps, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { Accordion } from '~/components/ui/primitives/accordion';
import { UiLocaleProvider } from '~/lib/i18n';

import {
  PaywallLimitedSaleSettings,
  PaywallSaleSettings,
  type PaywallSaleSettingsValue,
} from './paywall-sale-settings';

function render(value: PaywallSaleSettingsValue, published = false, available = true) {
  let mutations = 0;
  const props = { value, published, onChange: () => mutations++ };
  const html = renderToStaticMarkup(
    createElement(
      UiLocaleProvider,
      { language: 'ko' } as ComponentProps<typeof UiLocaleProvider>,
      createElement(
        Accordion,
        { multiple: true },
        createElement(PaywallLimitedSaleSettings, { ...props, available }),
        createElement(PaywallSaleSettings, props),
      ),
    ),
  );
  assert.equal(
    mutations,
    0,
    'Rendering or inspecting settings must not change the editor',
  );
  return html;
}

test('limited sales have a separate accordion and no quantity field until checked', () => {
  const html = render({ enabled: false, saleEndsAt: '', freeUnlockAfterSale: false });
  assert.match(html, /한정 판매로 설정/);
  assert.match(html, /판매 기간/);
  assert.doesNotMatch(html, /기간 제한 없음|>선택</);
  assert.equal(html.match(/aria-expanded="false"/g)?.length, 2);
  assert.doesNotMatch(html, /data-slot="date-time-picker"/);
  const checkboxes = [...html.matchAll(/<input\b[^>]*>/g)]
    .map((match) => match[0])
    .filter((element) => element.includes('type="checkbox"'));
  assert.equal(checkboxes.length, 3);
  assert.ok(!checkboxes[0].includes('disabled'));
  assert.ok(checkboxes[2].includes('disabled'));
  assert.doesNotMatch(html, /data-slot="number-field-input"/);
});

test('deadline uses BUI date/time controls and published settings keep expired schedules read-only', () => {
  const value = {
    enabled: true,
    saleEndsAt: '2020-01-01T00:00:00.000Z',
    freeUnlockAfterSale: true,
  };
  const html = render(value, true);
  assert.match(html, /data-slot="date-time-picker"/);
  assert.match(html, /판매 종료 · 무료 공개/);
  const clock = [...html.matchAll(/<input\b[^>]*>/g)]
    .map((match) => match[0])
    .find((element) => element.includes('type="time"'));
  assert.ok(clock?.includes('data-slot="input"'));
  assert.ok(clock?.includes('disabled'));
});

test('a checked limit shows a Number Field with steppers and locks it after publishing', () => {
  const value = {
    enabled: false,
    saleEndsAt: '',
    freeUnlockAfterSale: false,
    quantityLimited: true,
    maxSupply: 3,
  };
  const quantityField = (html: string) =>
    html.match(/<input\b[^>]*data-slot="number-field-input"[^>]*>/)?.[0];
  const draft = render(value);
  assert.match(draft, /3개 한정/);
  assert.match(draft, /data-slot="number-field-decrement"/);
  assert.match(draft, /data-slot="number-field-increment"/);
  assert.match(quantityField(draft) ?? '', /value="3"/);
  assert.doesNotMatch(quantityField(draft) ?? '', /\sdisabled=""/);
  assert.match(quantityField(render(value, true)) ?? '', /\sdisabled=""/);
});
