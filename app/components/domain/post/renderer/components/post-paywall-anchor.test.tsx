import assert from 'node:assert/strict';
import test from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import type { DraftBundlePaywall, LockedPaywall } from '~/lib/api/posts/types/post.types';
import { UiLocaleProvider } from '~/lib/i18n';
import { getPaywallAnchorId } from '~/lib/posts/paywall-anchor';

import { PostPaywallAnchorContext } from './post-paywall-anchor-context';
import { PostPaywallBoundary } from './post-paywall-boundary';

const key = 'part/one';
const locked = { postId: 'main', key, options: [] } as unknown as LockedPaywall;
const opened = {
  ...locked,
  scope: 'BLOCK',
  freeUnlockEnabled: true,
  freeUnlockAt: '2020-01-01',
} as unknown as DraftBundlePaywall;

function render({
  context = 'main',
  presentation = 'article',
  hoverPreview = true,
  paywall,
}: {
  context?: string | null;
  presentation?: 'article' | 'feed';
  hoverPreview?: boolean;
  paywall?: DraftBundlePaywall;
} = {}) {
  return renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <PostPaywallAnchorContext value={context}>
        <PostPaywallBoundary
          paywallBlock={{ id: 'gate', type: 'paywall', key }}
          lockedPaywall={locked}
          paywall={paywall}
          presentation={presentation}
          hoverPreview={hoverPreview}
        />
      </PostPaywallAnchorContext>
    </UiLocaleProvider>,
  );
}

test('the same detail anchor wraps locked loading and unlocked content states', () => {
  for (const html of [render(), render({ paywall: opened })]) {
    assert.match(html, new RegExp(`id="${getPaywallAnchorId(key)}"`));
    assert.match(html, /data-paywall-anchor="true" tabindex="-1"/);
    assert.equal([...html.matchAll(/data-paywall-anchor=/g)].length, 1);
  }
});

test('feed, measurement, standalone and quoted posts never claim the main permalink anchor', () => {
  for (const props of [
    { context: null },
    { context: 'another-post' },
    { presentation: 'feed' as const },
    { hoverPreview: false },
  ])
    assert.doesNotMatch(render(props), /data-paywall-anchor|id="paywall-/);
});
