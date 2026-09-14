import assert from 'node:assert/strict';
import { it } from 'node:test';

import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';

import { AnimatedCount } from './animated-count';

it('SSR and fresh mounts render the latest count with an empty animation overlay', () => {
  const render = () =>
    renderToString(
      <StrictMode>
        <AnimatedCount value={2400} formatValue={() => '2.4k'} />
      </StrictMode>,
    );
  const html = render();
  assert.equal(render(), html);
  assert.match(html, />2\.4k</);
  assert.equal((html.match(/<span/g) ?? []).length, 3);
  assert.doesNotMatch(html, /transform:|opacity:|[<>]NaN[<>]/);
});

it('normalizes invalid values and keeps the zero visibility choice explicit', () => {
  for (const value of [NaN, Infinity, -1, 0]) {
    const visible = renderToString(<AnimatedCount value={value} />);
    const hidden = renderToString(<AnimatedCount value={value} hideZero />);
    assert.match(visible, />0</);
    assert.doesNotMatch(visible.slice(0, visible.indexOf('>')), /class="[^"]*\bhidden\b/);
    assert.match(hidden.slice(0, hidden.indexOf('>')), /class="[^"]*\bhidden\b/);
  }
  assert.doesNotMatch(
    renderToString(<AnimatedCount value={1} hideZero />).split('>')[0],
    /class="[^"]*\bhidden\b/,
  );
});
