import assert from 'node:assert/strict';
import { test } from 'node:test';

import { type ComponentProps, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { Accordion } from '~/components/ui/primitives/accordion';
import { UiLocaleProvider } from '~/lib/i18n';

import {
  PaywallSaleSettings,
  type PaywallSaleSettingsValue,
} from './paywall-sale-settings';

function render(value: PaywallSaleSettingsValue, published = false) {
  let mutations = 0;
  const html = renderToStaticMarkup(
    createElement(
      UiLocaleProvider,
      { language: 'ko' } as ComponentProps<typeof UiLocaleProvider>,
      createElement(
        Accordion,
        { multiple: true },
        createElement(PaywallSaleSettings, {
          value,
          published,
          onChange: () => {
            mutations++;
          },
        }),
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

test('optional unlimited policy exposes a collapsed BUI Accordion and disables free release without a deadline', () => {
  const html = render({ enabled: false, saleEndsAt: '', freeUnlockAfterSale: false });
  assert.match(html, /판매 기간/);
  assert.doesNotMatch(html, /기간 제한 없음|>선택</);
  assert.match(html, /aria-expanded="false"/);
  assert.doesNotMatch(html, /data-slot="date-time-picker"/);
  const checkboxes = [...html.matchAll(/<input\b[^>]*>/g)]
    .map((match) => match[0])
    .filter((element) => element.includes('type="checkbox"'));
  assert.equal(checkboxes.length, 2);
  assert.ok(checkboxes[1].includes('disabled'));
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
  assert.match(html, /게시 후에는 판매 기간과 무료 공개 설정을 바꿀 수 없어요/);
  const clock = [...html.matchAll(/<input\b[^>]*>/g)]
    .map((match) => match[0])
    .find((element) => element.includes('type="time"'));
  assert.ok(clock?.includes('data-slot="input"'));
  assert.ok(clock?.includes('disabled'));
});
