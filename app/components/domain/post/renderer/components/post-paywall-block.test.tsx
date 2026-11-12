import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import type { ComponentProps, ReactNode } from 'react';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import type { PaywallBlock } from '~/common/types/post-blocks-v1.types';
import type { DraftBundlePaywall, LockedPaywall } from '~/lib/api/posts/types/post.types';

import * as renderUnits from '../utils/post-render-units';
import { PostContentLanguageContext } from './post-content-language-context';

type PaywallProps = ComponentProps<
  typeof import('./post-paywall-block').PostPaywallBlock
>;
type BlockRenderer = typeof import('../post-block-renderer').PostBlockRenderer;
type DocumentRenderer = typeof import('../post-document-renderer').PostDocumentRenderer;

// Keep the production branching/renderers while avoiding the unrelated wallet and
// payment imports. Their components are represented by explicit output markers.
function loadModule<T>(path: string, dependencies: Record<string, unknown>): T {
  const { outputText } = ts.transpileModule(
    readFileSync(new URL(path, import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  );
  const module = { exports: {} as T };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(name in dependencies, `Unexpected paywall test import: ${name}`);
      return dependencies[name];
    },
    module,
    module.exports,
  );
  return module.exports;
}

const gate: PaywallBlock = { id: 'gate', type: 'paywall', key: 'paid-section' };
const paywall = {
  key: gate.key,
  scope: 'BLOCK',
  options: [],
  structure: {
    version: 1,
    blocks: [
      {
        id: 'paid-body',
        type: 'paragraph',
        content: [{ type: 'text', text: 'Authorized body' }],
      },
    ],
  },
} as DraftBundlePaywall;
let lockedProps: unknown;
const { PostPaywallBlock } = loadModule<{
  PostPaywallBlock: (props: PaywallProps) => ReactNode;
}>('./post-paywall-block.tsx', {
  react: React,
  'react/jsx-runtime': jsxRuntime,
  'tailwind-variants': {
    cn: (...parts: unknown[]) => parts.filter(Boolean).join(' '),
  },
  './post-content-language-context': { PostContentLanguageContext },
  './post-paywall-access': {
    PaywallAccessHeader: ({ actionClassName }: { actionClassName?: string }) => (
      <header data-access-header className={actionClassName} />
    ),
  },
  './post-paywall-region': {
    PostPaywallRegion: ({
      paywall,
      children,
      className,
    }: {
      paywall: DraftBundlePaywall;
      children?: ReactNode;
      className?: string;
    }) => (
      <section data-detail-region={paywall.key} className={className}>
        {children}
      </section>
    ),
  },
  './post-locked-paywall/post-locked-paywall': {
    PostLockedPaywall: (props: unknown) => {
      lockedProps = props;
      return <div data-locked-checkout />;
    },
  },
});

function render(props: Partial<PaywallProps> = {}) {
  return renderToStaticMarkup(
    <PostPaywallBlock paywallBlock={gate} paywall={paywall} {...props}>
      <p>Authorized body</p>
    </PostPaywallBlock>,
  );
}

test('feed and legacy direct callers preserve the access header and authorized body', () => {
  const legacy = render({ paidPreviewClassName: 'access-action', className: 'custom' });
  const feed = render({
    presentation: 'feed',
    paidPreviewClassName: 'access-action',
    className: 'custom',
  });
  assert.equal(feed, legacy);
  assert.match(feed, /data-paywall-key="paid-section"/);
  assert.match(feed, /class="paywall-block relative custom"/);
  assert.match(
    feed,
    /<header data-access-header="true" class="access-action"><\/header>/,
  );
  assert.match(feed, /Authorized body/);
  assert.doesNotMatch(feed, /data-detail-region/);
});

test('authorized article body uses the gutter region without the in-flow feed header', () => {
  const article = render({ presentation: 'article', className: 'custom' });
  assert.match(article, /data-detail-region="paid-section" class="custom"/);
  assert.match(article, /<p>Authorized body<\/p>/);
  assert.doesNotMatch(article, /data-access-header|paywall-block/);
});

test('measurement and preview opt-out render authorized content without interactive controls', () => {
  for (const presentation of ['article', 'feed'] as const) {
    const markup = render({ presentation, hoverPreview: false });
    assert.match(markup, /data-paywall-key="paid-section"/);
    assert.match(markup, /Authorized body/);
    assert.doesNotMatch(markup, /data-detail-region|data-access-header/);
  }
});

test('locked content forwards its article or feed presentation to checkout', () => {
  const lockedPaywall = { key: gate.key, options: [] } as unknown as LockedPaywall;
  const filesById = {};
  for (const presentation of ['article', 'feed'] as const) {
    const markup = render({
      paywall: undefined,
      lockedPaywall,
      filesById,
      presentation,
      className: 'locked-custom',
    });
    assert.deepEqual(lockedProps, {
      lockedPaywall,
      filesById,
      presentation,
      className: 'locked-custom',
    });
    assert.match(markup, /data-locked-checkout/);
    assert.doesNotMatch(markup, /Authorized body|data-detail-region|data-access-header/);
  }
});

const boundary = { PostPaywallBoundary: PostPaywallBlock };
const componentStubs = Object.fromEntries(
  [
    'code',
    'divider',
    'embed',
    'heading',
    'html',
    'image',
    'image-carousel',
    'link-preview',
    'list',
    'paragraph',
    'quote',
    'table',
    'video',
  ].map((name) => [
    `./components/post-${name}-block`,
    {
      [`Post${name
        .split('-')
        .map((part) => part[0].toUpperCase() + part.slice(1))
        .join('')}Block`]: () => <p>Authorized body</p>,
    },
  ]),
);
const { PostBlockRenderer } = loadModule<{ PostBlockRenderer: BlockRenderer }>(
  '../post-block-renderer.tsx',
  {
    'react/jsx-runtime': jsxRuntime,
    '~/components/ui/patterns/crypto-ticker': { CryptoTicker: () => null },
    '~/lib/i18n': { useUiTranslation: () => (key: string) => key },
    ...componentStubs,
    './components/post-paywall-boundary': boundary,
    './components/post-widget-preview': { PostWidgetPreview: () => null },
    './utils/post-document-i18n': { resolveEffectiveI18nLocale: () => 'en' },
    './utils/post-external-widget': { isPostExternalWidget: () => false },
    './utils/post-inline-i18n': {
      useResolveInlineI18n: () => ({ localizedNodes: undefined, plainText: undefined }),
    },
  },
);

test('standalone paywall blocks inherit article/feed context and skip gutter controls for measurement', () => {
  const props = { block: gate, paywall: { byKey: { [gate.key]: paywall } } };
  const article = renderToStaticMarkup(<PostBlockRenderer {...props} />);
  const feed = renderToStaticMarkup(
    <PostBlockRenderer {...props} presentation={{ variant: 'feed' }} />,
  );
  const measurement = renderToStaticMarkup(<PostBlockRenderer {...props} measurement />);
  assert.match(article, /data-detail-region/);
  assert.doesNotMatch(article, /data-access-header/);
  assert.match(feed, /data-access-header/);
  assert.doesNotMatch(measurement, /data-detail-region|data-access-header/);
});

const { PostDocumentRenderer } = loadModule<{
  PostDocumentRenderer: DocumentRenderer;
}>('../post-document-renderer.tsx', {
  react: React,
  'react/jsx-runtime': jsxRuntime,
  '~/components/ui/primitives/button': { Button: () => null },
  '~/lib/i18n': { useUiTranslation: () => (key: string) => key },
  './components/post-content-language-context': {
    PostContentLanguageContext,
  },
  './components/post-paywall-boundary': boundary,
  './hooks/use-post-document-clamp': {
    usePostDocumentClamp: ({ options }: { options: unknown }) => ({
      shouldClamp: !!options,
      expanded: false,
      expand: () => {},
      ready: true,
      planMap: new Map(),
      hasHidden: false,
      measurementBlocks: [],
    }),
  },
  './hooks/use-post-social-preview': {
    usePostSocialPreview: () => ({ callbacks: new Map() }),
  },
  './post-block-renderer': { PostBlockRenderer },
  './post-renderer.variants': { postDocumentVariants: () => undefined },
  './utils/post-document-clamp': {},
  './utils/post-render-units': renderUnits,
});

test('grouped authorized paywalls inherit document context and remain control-free while clamped', () => {
  const props = {
    document: { version: 1 as const, blocks: [gate] },
    paywall: { byKey: { [gate.key]: paywall } },
  };
  const article = renderToStaticMarkup(<PostDocumentRenderer {...props} />);
  const feed = renderToStaticMarkup(
    <PostDocumentRenderer {...props} presentation={{ variant: 'feed' }} />,
  );
  const clamped = renderToStaticMarkup(
    <PostDocumentRenderer
      {...props}
      presentation={{ variant: 'feed' }}
      clamp={{ lines: 7 }}
    />,
  );
  assert.match(article, /data-detail-region/);
  assert.match(article, /Authorized body/);
  assert.doesNotMatch(article, /data-access-header/);
  assert.match(feed, /data-access-header/);
  assert.match(feed, /Authorized body/);
  assert.match(clamped, /Authorized body/);
  assert.doesNotMatch(clamped, /data-detail-region|data-access-header/);
});

test('locked reader cards use the document locale and restore authored text for the original view', () => {
  const lockedPaywall = {
    key: gate.key,
    title: '유료 구간 제목',
    description: '작성자 소개',
    publicI18n: { title: { en: 'Paid section title', ja: '有料セクション' } },
    options: [],
  } as LockedPaywall;
  for (const [locale, title] of [
    ['en', 'Paid section title'],
    ['ja', '有料セクション'],
    [null, '유료 구간 제목'],
  ] as const) {
    renderToStaticMarkup(
      <PostDocumentRenderer
        document={{ version: 1, blocks: [gate] }}
        paywall={{ lockedByKey: { [gate.key]: lockedPaywall } }}
        translation={{ postLang: 'KO', locale }}
      />,
    );
    assert.deepEqual(lockedProps, {
      lockedPaywall: { ...lockedPaywall, title },
      filesById: undefined,
      presentation: 'article',
      className: undefined,
    });
  }
});
