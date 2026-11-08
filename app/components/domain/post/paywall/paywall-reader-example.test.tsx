import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import type { ComponentProps, ReactElement, ReactNode } from 'react';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import { buildPaywallReaderExample } from '~/common/fixtures/paywall-reader-examples';
import { UiLocaleProvider } from '~/lib/i18n';
import { getPaywallSaleState } from '~/lib/posts/paywall-sale-status';

import { PostHeadingBlock } from '../renderer/components/post-heading-block';
import { PostListBlock } from '../renderer/components/post-list-block';
import { PostParagraphBlock } from '../renderer/components/post-paragraph-block';
import { PaywallAccessHeader } from '../renderer/components/post-paywall-access';
import type { PaywallPurchaseCard } from './paywall-purchase-card';
import type {
  PaywallReaderExample as Example,
  PaywallReaderExampleProps,
  PaywallReaderExampleState,
} from './paywall-reader-example';

type CardProps = ComponentProps<typeof PaywallPurchaseCard>;
type DemoModule = {
  PaywallReaderExample: typeof Example;
  nextPaywallReaderExampleState: typeof import('./paywall-reader-example').nextPaywallReaderExampleState;
};
const source = readFileSync(
  new URL('./paywall-reader-example.tsx', import.meta.url),
  'utf8',
);
let lastCard: CardProps | undefined;
const Card = (props: CardProps) => {
  // Test-only sink: record the sandbox props passed to the CSS-isolated frame.
  // eslint-disable-next-line react-hooks/globals
  lastCard = props;
  return (
    <section data-demo-card data-stage={props.stage}>
      {props.title}
    </section>
  );
};
const Region = ({ children }: { children: ReactNode }) => (
  <section data-demo-reading-region>{children}</section>
);

/** Keep the actual adapter and text/access renderers. CSS-bearing frame and
 * browser scheduling are isolated; an unexpected transport import fails here. */
function load(hooks: unknown = React): DemoModule {
  const dependencies: Record<string, unknown> = {
    react: hooks,
    'react/jsx-runtime': jsxRuntime,
    'tailwind-variants': {
      cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
    },
    '~/components/ui/primitives/button': {
      Button: ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
        <button onClick={onClick}>{children}</button>
      ),
    },
    '~/lib/i18n': { UiLocaleProvider },
    '../renderer/components/post-heading-block': { PostHeadingBlock },
    '../renderer/components/post-list-block': { PostListBlock },
    '../renderer/components/post-paragraph-block': { PostParagraphBlock },
    '../renderer/components/post-paywall-access': { PaywallAccessHeader },
    '../renderer/components/post-paywall-region': { PostPaywallRegion: Region },
    './paywall-purchase-card': { PaywallPurchaseCard: Card },
  };
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const module = { exports: {} as DemoModule };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(name in dependencies, `Unexpected reader demo dependency: ${name}`);
      return dependencies[name];
    },
    module,
    module.exports,
  );
  return module.exports;
}
const actual = load();
const fixture = buildPaywallReaderExample();
function markup(props: Partial<PaywallReaderExampleProps> = {}) {
  lastCard = undefined;
  return renderToStaticMarkup(
    <actual.PaywallReaderExample fixture={fixture} {...props} />,
  );
}

test('all languages and cover variants start locked and explicitly prevent real payment', () => {
  for (const language of ['en', 'ja', 'ko'] as const) {
    for (const withThumbnail of [true, false]) {
      const example = buildPaywallReaderExample({ language, withThumbnail });
      const html = markup({ fixture: example });
      assert.match(html, new RegExp(`lang="${language}"`));
      assert.ok(html.includes(example.sandboxNotice));
      assert.equal(lastCard?.preview, true);
      assert.equal(lastCard?.stage, 'preview');
      assert.equal(lastCard?.thumbnailUrl, example.thumbnailUrl);
      assert.deepEqual(lastCard?.structurePreview, example.structurePreview);
      assert.deepEqual(lastCard?.options, example.options);
      assert.doesNotMatch(html, /paywall-example-unlocked-body/);
    }
  }
});

test('busy and recovery examples keep the real card adapter in sandbox mode', () => {
  for (const initialState of [
    'options',
    'loading',
    'connecting',
    'signing',
    'settle',
    'recovery',
  ] as const) {
    markup({ initialState });
    assert.equal(lastCard?.stage, initialState);
    assert.equal(lastCard?.preview, true);
    assert.equal(typeof lastCard?.onPay, 'function');
    assert.equal(typeof lastCard?.onRetry, 'function');
  }
});

test('sale examples use existing deadline/public policy without network checks', () => {
  markup({ initialState: 'ended' });
  assert.equal(lastCard?.saleEnded, true);
  assert.equal(getPaywallSaleState(lastCard?.sale).state, 'ended');
  markup({ sale: 'deadline' });
  assert.equal(getPaywallSaleState(lastCard?.sale).showDeadline, true);
  markup({ sale: 'free-after' });
  assert.equal(getPaywallSaleState(lastCard?.sale).showDeadline, false);
});

test('unlocked detail uses pure real body renderers without changing the docs outline', () => {
  const html = markup({ initialState: 'purchased', presentation: 'article' });
  assert.match(html, /data-demo-reading-region/);
  assert.match(html, /paywall-example-unlocked-body/);
  assert.match(html, /<ul\b/);
  assert.doesNotMatch(html, /data-demo-card|paywall-access-header|<h[1-6]\b/);
  assert.doesNotMatch(html, new RegExp(`id="${fixture.id}-heading"`));
});

test('feed preserves purchased/author labels; free release never fabricates a receipt', () => {
  const purchased = markup({ initialState: 'purchased', presentation: 'feed' });
  assert.match(purchased, /data-access-kind="purchased"/);
  assert.match(purchased, /구매 내역/);
  assert.doesNotMatch(purchased, /트랜잭션|0x[a-fA-F0-9]{20}/);
  const author = markup({ initialState: 'author', presentation: 'feed' });
  assert.match(author, /data-access-kind="author"/);
  assert.match(author, /판매 정보/);
  const free = markup({ initialState: 'public', presentation: 'feed' });
  assert.match(free, /data-access-kind="public"/);
  assert.doesNotMatch(free, /구매 내역|data-demo-card/);
});

test('local flow cannot unlock from preview/options and only advances from valid stages', () => {
  const next = actual.nextPaywallReaderExampleState;
  assert.equal(next('preview', 'confirmed'), 'preview');
  assert.equal(next('options', 'confirmed'), 'options');
  assert.equal(next('ended', 'purchase'), 'ended');
  assert.equal(next('preview', 'pay'), 'preview');
  assert.equal(next('preview', 'purchase'), 'options');
  assert.equal(next('options', 'back'), 'preview');
  assert.equal(next('options', 'pay'), 'signing');
  assert.equal(next('signing', 'confirmed'), 'settle');
  assert.equal(next('settle', 'confirmed'), 'purchased');
  assert.equal(next('recovery', 'confirmed'), 'purchased');
  assert.equal(next('purchased', 'reset'), 'preview');
});

function controller(initialState: PaywallReaderExampleState = 'preview') {
  const values: unknown[] = [];
  let cursor = 0;
  let effects: (() => void | (() => void))[] = [];
  const hooks = {
    useState(initial: unknown) {
      const index = cursor++;
      if (!(index in values))
        values[index] = typeof initial === 'function' ? initial() : initial;
      return [
        values[index],
        (next: unknown) => {
          values[index] = typeof next === 'function' ? next(values[index]) : next;
        },
      ];
    },
    useEffect(setup: () => void | (() => void)) {
      effects.push(setup);
    },
  };
  const demo = load(hooks);
  function render() {
    cursor = 0;
    effects = [];
    return demo.PaywallReaderExample({ fixture, initialState });
  }
  function find(
    node: ReactNode,
    type: unknown,
  ): ReactElement<Record<string, unknown>> | undefined {
    if (!React.isValidElement<Record<string, unknown>>(node)) return;
    if (node.type === type) return node;
    for (const child of React.Children.toArray(node.props.children as ReactNode)) {
      const found = find(child, type);
      if (found) return found;
    }
  }
  return {
    card: () => find(render(), Card)?.props as CardProps | undefined,
    state: () =>
      (render() as ReactElement<Record<string, unknown>>).props.children as ReactElement<
        Record<string, unknown>
      >,
    effect: () => effects[0](),
    unmount: () => {
      effects = [];
    },
  };
}

test('actual card callbacks run the disposable local signing→confirmation→unlock flow', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const demo = controller();
  demo.card()?.onPurchase();
  assert.equal(demo.card()?.stage, 'options');
  demo.card()?.onPay();
  assert.equal(demo.card()?.stage, 'signing');
  demo.effect();
  context.mock.timers.tick(650);
  assert.equal(demo.card()?.stage, 'settle');
  demo.effect();
  context.mock.timers.tick(650);
  assert.equal(demo.card(), undefined);
  assert.equal(demo.state().props['data-example-state'], 'purchased');
});

test('unmount cleanup cancels the local completion timer', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const demo = controller('options');
  demo.card()?.onPay();
  assert.equal(demo.card()?.stage, 'signing');
  const cleanup = demo.effect();
  if (cleanup) cleanup();
  context.mock.timers.tick(5_000);
  assert.equal(demo.card()?.stage, 'signing');
});
