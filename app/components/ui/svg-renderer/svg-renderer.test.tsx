import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import { sanitizeSvg, scopeSvgValue } from './sanitize-svg';
import { SvgRenderer } from './svg-renderer';

test('server output never injects SVG markup and retains a stable fallback', () => {
  const markup = renderToStaticMarkup(
    <SvgRenderer
      svg='<svg onload="alert(1)"><script>alert(1)</script></svg>'
      fallback={<span>BTC</span>}
    />,
  );
  assert.match(markup, /BTC/);
  assert.doesNotMatch(markup, /onload|script|alert\(/);
  assert.equal(sanitizeSvg('<svg/>', 'test'), null);
});

test('gradient and clip references are isolated to their instance', () => {
  const ids = new Map([
    ['paint', 'svg-r1-0'],
    ['clip', 'svg-r1-1'],
  ]);
  assert.equal(scopeSvgValue('url(#paint)', ids), 'url(#svg-r1-0)');
  assert.equal(scopeSvgValue("url('#clip')", ids), 'url(#svg-r1-1)');
  assert.equal(scopeSvgValue('url( #paint ) #fff', ids), 'url(#svg-r1-0) #fff');
  assert.equal(scopeSvgValue('#f7931a', ids), '#f7931a');
});

test('remote, missing, escaped and active paint references are rejected', () => {
  const ids = new Map([['paint', 'svg-r1-0']]);
  for (const value of [
    'url(https://example.test/pixel)',
    'url(//example.test/pixel)',
    'url(data:image/svg+xml;base64,x)',
    'url(#missing)',
    'u\\72l(https://example.test)',
    'expression(alert(1))',
  ]) {
    assert.equal(scopeSvgValue(value, ids), null, value);
  }
});
