import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

import { HeartIcon } from '~/components/icons';
import { Button, type ButtonProps } from '~/components/ui/primitives/button';
import type { OutletProduct, OutletSectionProduct } from '~/lib/outlet/outlet.types';

import { loadModule } from '../../../../tests/helpers/load-module';
import { outletCopy } from './outlet-copy';

let toggles = 0;
let logins = 0;
let buttonProps: ButtonProps;
let state = { isFavorite: false, pending: false, error: null as Error | null };
const { OutletFavoriteButton } = loadModule<typeof import('./outlet-favorite-button')>(
  new URL('./outlet-favorite-button.tsx', import.meta.url),
  {
    'react/jsx-runtime': jsxRuntime,
    react: React,
    '~/components/icons': { HeartIcon },
    '~/components/ui/primitives/button': {
      Button: (props: ButtonProps) => {
        buttonProps = props;
        return <Button {...props} />;
      },
    },
    '~/lib/outlet/use-outlet-favorite': {
      useOutletFavorite: () => ({ ...state, toggle: () => toggles++ }),
    },
    '~/stores/use-login-dialog-store': { openLoginDialog: () => logins++ },
    './outlet-copy': { outletCopy },
  },
);

const product = {
  id: 'section-a',
  post: { title: 'Original post' },
  section: { id: 'section-a', title: 'Saved section', status: 'selling' },
} as OutletSectionProduct;
const render = (
  viewerId: string | null = 'viewer',
  item: OutletProduct = product,
  language = 'en',
) =>
  renderToStaticMarkup(
    <OutletFavoriteButton product={item} viewerId={viewerId} language={language} />,
  );
const click = () => buttonProps.onClick?.({} as never);

beforeEach(() => {
  toggles = 0;
  logins = 0;
  state = { isFavorite: false, pending: false, error: null };
});

test('favorite button uses the shared heart icon and exposes its action and state', () => {
  let html = render();
  assert.match(html, /<button\b[^>]*type="button"/);
  assert.match(html, /aria-pressed="false"/);
  assert.match(html, /aria-label="Add to wishlist: Saved section"/);
  assert.match(html, /text-muted-foreground/);
  assert.doesNotMatch(html, /fill-brand/);
  assert.match(html, /absolute top-1 right-1 z-10 size-7/);
  assert.match(html, /size-3\.75 fill-surface\/40 text-muted-foreground\/60/);
  click();
  assert.equal(toggles, 1);
  state.isFavorite = true;
  html = render();
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /aria-label="Remove from wishlist: Saved section"/);
  assert.match(html, /fill-brand text-brand-text/);
  assert.equal(logins, 0);
});

test('anonymous activation opens login without changing favorites', () => {
  render(null);
  click();
  assert.equal(logins, 1);
  assert.equal(toggles, 0);
});

test('pending mutations show the updated heart without loading UI and block repeated activation', () => {
  for (const isFavorite of [true, false]) {
    state = { isFavorite, pending: true, error: null };
    const html = render();
    assert.match(html, new RegExp(`aria-pressed="${isFavorite}"`));
    assert.doesNotMatch(html, /aria-busy=|aria-disabled=|disabled=""|data-loading=""/);
    assert.equal((html.match(/<svg\b/g) || []).length, 1);
    if (isFavorite) assert.match(html, /fill-brand text-brand-text/);
    else assert.doesNotMatch(html, /fill-brand/);
    click();
  }
  assert.equal(toggles, 0);
});

test('failed changes announce localized retry copy without leaking server messages', () => {
  state.error = new Error('private server response');
  for (const language of ['ko', 'en', 'ja']) {
    const html = render('viewer', product, language);
    assert.match(html, /aria-describedby="[^"]+"/);
    assert.match(html, /role="alert"/);
    assert.ok(html.includes(outletCopy(language).favoriteError));
    assert.doesNotMatch(html, /private server response/);
  }
  click();
  assert.equal(toggles, 1);
});

test('unavailable items cannot be newly saved but existing favorites remain removable', () => {
  const unavailable = {
    ...product,
    section: { ...product.section, status: 'unavailable' as const },
  };
  assert.match(render('viewer', unavailable), /disabled=""/);
  click();
  assert.equal(toggles, 0);
  state.isFavorite = true;
  assert.doesNotMatch(render('viewer', unavailable), /disabled=""/);
  click();
  assert.equal(toggles, 1);
});
