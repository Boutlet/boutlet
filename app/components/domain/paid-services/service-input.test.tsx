import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { ServiceInput } from './service-input';

test('all buyer controls reference their own visible description, including across form previews', () => {
  const properties = {
    symbol: { type: 'string', maxLength: 10, description: '예시 BTC' },
    question: {
      type: 'string',
      maxLength: 400,
      description: '질문을 입력하세요.\n두 줄도 가능해요.',
    },
    score: { type: 'number', description: '점수를 입력하세요.' },
    count: { type: 'integer', description: '횟수를 입력하세요.' },
    locale: {
      type: 'string',
      maxLength: 2,
      enum: ['ko', 'en'],
      description: '결과 언어를 선택하세요.',
    },
    detailed: { type: 'boolean', description: '상세 결과를 포함합니다.' },
    extra: { type: 'string', maxLength: 10 },
    blank: { type: 'string', maxLength: 10, description: '  ' },
  };
  const form = (
    <ServiceInput
      schema={{ type: 'object', properties }}
      values={{}}
      onChange={() => {}}
    />
  );
  const html = renderToStaticMarkup(
    <>
      {form}
      {form}
    </>,
  );
  const controls = [...html.matchAll(/<[^>]*\baria-describedby="([^"]+)"[^>]*>/g)];
  assert.equal(controls.length, 12);
  assert.equal(new Set(controls.map(([, id]) => id)).size, 12);
  const kinds = {
    symbol: /<input\b[^>]*type="text"/,
    question: /<textarea\b/,
    score: /<input\b[^>]*type="number"/,
    count: /<input\b[^>]*type="number"/,
    locale: /role="combobox"/,
    detailed: /role="checkbox"/,
  };
  for (const [control, id] of controls) {
    const name = id.split('-').at(-2) as keyof typeof kinds;
    assert.match(control, kinds[name]);
    assert.ok(html.includes(`<p id="${id}"`));
    assert.ok(html.includes(`>${properties[name].description}</p>`));
  }
});

test('translated buyer fields keep their original schema keys, limits and submitted values', () => {
  const schema = {
    type: 'object',
    properties: {
      symbol: { type: 'string', title: '종목', description: '예시 BTC', maxLength: 3 },
      period: { type: 'string', title: '기간', enum: ['7d', '30d'] },
    },
    required: ['symbol'],
  };
  const html = renderToStaticMarkup(
    <ServiceInput
      schema={schema}
      values={{ symbol: 'BTC', period: '7d' }}
      onChange={() => {}}
      translations={{
        symbol: { title: 'Asset symbol', description: 'For example BTC.' },
      }}
    />,
  );
  assert.match(html, /Asset symbol \*/);
  assert.match(html, /maxLength="3"/i);
  assert.match(html, /value="BTC"/);
  assert.match(html, /For example BTC\./);
  assert.match(html, /기간/);
  assert.match(html, /7d/);
  assert.equal(schema.properties.symbol.title, '종목');
});

test('stored buyer, trial and admin forms keep field order after JSONB reorders properties', () => {
  const properties = {
    lang: { type: 'string', title: '언어', enum: ['한국어', 'English'] },
    note: { type: 'string', title: '메모', maxLength: 100 },
    symbol: { type: 'string', title: '종목', enum: ['BTC', 'ETH'] },
  };
  const form = (options: Record<string, unknown>) =>
    renderToStaticMarkup(
      <ServiceInput
        schema={{ type: 'object', properties, ...options }}
        values={{}}
        onChange={() => {}}
        translations={{
          symbol: { title: 'Asset' },
          lang: { title: 'Language' },
          note: { title: 'Notes' },
        }}
      />,
    );
  const explicit = form({
    required: ['lang', 'symbol'],
    'x-boutlet-field-order': ['symbol', 'note', 'lang'],
  });
  assert.match(explicit, />Asset \*<.*?>Notes<.*?>Language \*</s);
  const legacy = form({ required: ['symbol', 'note', 'lang'] });
  assert.match(legacy, />Asset \*<.*?>Notes \*<.*?>Language \*</s);
  const mixedLegacy = form({ required: ['symbol'] });
  assert.match(mixedLegacy, />Language<.*?>Notes<.*?>Asset \*</s);
});
