import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '../../../../..');

/** Execute real domain components while the native ACK boundary is deterministic. */
function load(file: string, stubs: Record<string, unknown>, expose = '', globals = {}) {
  const module = { exports: {} as Record<string, any> };
  const source = readFileSync(path.join(root, file), 'utf8');
  const code = ts.transpileModule(source + expose, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    require(name: string) {
      if (name in stubs) return stubs[name];
      if (name === 'react') return React;
      if (name === 'react/jsx-runtime') return require(name);
      throw new Error(`Unexpected test import: ${name}`);
    },
    ...globals,
  });
  return module.exports;
}

const ui = { useUiTranslation: () => (key: string) => key };
const identity = ({ children }: { children?: React.ReactNode }) => children;

for (const mobile of [true, false]) {
  test(`comments ${mobile ? 'Drawer' : 'Dialog'} waits for native ACK before rendering/refreshing`, () => {
    for (const actualOpen of [false, true]) {
      const shells: any[] = [];
      let refreshes = 0;
      let requested: boolean | undefined;
      let cancel: (() => void) | undefined;
      const effects: Array<() => void> = [];
      const changes: boolean[] = [];
      const completed: boolean[] = [];
      const tracked: boolean[] = [];
      const complete = (open: boolean) => completed.push(open);
      const Shell = (props: any) => {
        shells.push(props);
        return <div>{props.children}</div>;
      };
      const module = load(
        'app/components/domain/post/comments/post-comments-overlay.tsx',
        {
          react: {
            ...React,
            useEffect: (effect: () => void) => effects.push(effect),
            useLayoutEffect: () => {},
            useSyncExternalStore: () => mobile,
          },
          '@tanstack/react-query': { useQueryClient: () => ({}) },
          '~/hooks/use-native-mobile-overlay-gate': {
            useNativeMobileOverlayGate: (open: boolean, onCancel: () => void) => {
              requested = open;
              cancel = onCancel;
              return { open: actualOpen, onOpenChangeComplete: complete };
            },
          },
          '~/components/domain/post/post-item': {
            PostItemContent: ({ readTracking }: any) => {
              tracked.push(readTracking.enabled);
              return null;
            },
          },
          '~/lib/lists/infinite-list': {},
          '~/lib/posts/home-posts-cache': {},
          '~/lib/posts/post-detail': {},
          './index': {
            CommentComposer: () => null,
            PostCommentsList: () => null,
            usePostCommentsUI: () => ({
              data: {
                refresh: () => {
                  refreshes++;
                },
              },
            }),
          },
          './post-comments-dialog': { PostCommentsDialog: Shell },
          './post-comments-drawer': { PostCommentsDrawer: Shell },
          './post-comments-overlay-context': { PostCommentsOverlayContext: {} },
        },
        '\nexport { OverlayContent };',
      );
      renderToStaticMarkup(
        React.createElement(module.OverlayContent, {
          post: { id: 'post' },
          scope: { viewerId: null, language: 'ko' },
          resources: {},
          open: true,
          onOpenChange: (open: boolean) => changes.push(open),
          selected: { id: 'post', intent: 'read', sequence: 1 },
          positions: new Map(),
          finalFocus: () => false,
        }),
      );
      effects.forEach((effect) => effect());
      const shell = shells[0];
      assert.equal(requested, true);
      assert.equal(shell.open, actualOpen);
      assert.equal(refreshes, actualOpen ? 1 : 0);
      assert.deepEqual(tracked, mobile ? [] : [actualOpen]);
      assert.equal(shell.onOpenChangeComplete, complete);
      shell.onOpenChangeComplete(false);
      assert.deepEqual(completed, [false]);
      cancel?.();
      assert.deepEqual(changes, [false]);
    }
  });

  test(`reaction ${mobile ? 'Drawer' : 'Popover'} uses gated visibility and shares close completion`, () => {
    for (const actualOpen of [false, true]) {
      const shells: any[] = [];
      let cancel: (() => void) | undefined;
      let active: string | null = 'post';
      const completed: boolean[] = [];
      const complete = (open: boolean) => completed.push(open);
      const Shell = (props: any) => {
        shells.push(props);
        return null;
      };
      const module = load(
        'app/components/domain/post/post-item/components/post-reaction-menu.tsx',
        {
          '~/components/ui/primitives/drawer': { Drawer: Shell },
          '~/components/ui/primitives/popover': { Popover: Shell },
          '~/components/ui/primitives/tooltip': { TooltipProvider: identity },
          '~/hooks/use-native-mobile-overlay-gate': {
            useNativeMobileOverlayGate: (open: boolean, onCancel: () => void) => {
              assert.equal(open, true);
              cancel = onCancel;
              return { open: actualOpen, onOpenChangeComplete: complete };
            },
          },
          '~/lib/i18n': ui,
          '~/stores/use-login-dialog-store': {},
          './post-reaction-button': { PostReactionButton: () => null },
          './reaction-picker': {},
          './reaction-summary-chips': {},
        },
        '\nexport { MenuContext };',
      );
      renderToStaticMarkup(
        React.createElement(
          module.MenuContext.Provider,
          {
            value: {
              active,
              mobile,
              setActive: (next: any) => {
                active = typeof next === 'function' ? next(active) : next;
              },
            },
          },
          React.createElement(module.PostReactionMenu, {
            postId: 'post',
            summary: { total: 0, byKind: {}, myKinds: [] },
            language: 'ko',
            loggedIn: true,
            onToggle: () => {},
            onOpen: () => {},
          }),
        ),
      );
      const shell = shells[0];
      assert.equal(shell.open, actualOpen);
      assert.equal(shell.onOpenChangeComplete, complete);
      assert.deepEqual(
        completed,
        [],
        'requesting close must not imply transition completion',
      );
      shell.onOpenChange(false);
      assert.equal(active, null);
      assert.deepEqual(completed, []);
      shell.onOpenChangeComplete(false);
      assert.deepEqual(completed, [false]);
      active = 'post';
      cancel?.();
      assert.equal(active, null);
    }
  });
}

test('comments Drawer completion preserves iOS focus after opening and reports closed completion', () => {
  let drawer: any;
  const completed: boolean[] = [];
  let focused = 0;
  const target = {
    style: {},
    focus: () => {
      focused++;
    },
  };
  const module = load(
    'app/components/domain/post/comments/post-comments-drawer.tsx',
    {
      '~/components/ui/primitives/drawer': {
        Drawer: (props: any) => {
          drawer = props;
          return null;
        },
      },
      '~/lib/i18n': ui,
    },
    '',
    { window: { scrollTo: () => {} } },
  );
  renderToStaticMarkup(
    React.createElement(module.PostCommentsDrawer, {
      open: true,
      onOpenChange: () => {},
      onOpenChangeComplete: (open: boolean) => completed.push(open),
      composer: null,
      scrollRef: () => {},
      finalFocus: () => false,
      titleRef: { current: target },
      composerInputRef: { current: null },
    }),
  );
  drawer.onOpenChangeComplete(true);
  assert.equal(focused, 1);
  drawer.onOpenChangeComplete(false);
  assert.equal(focused, 1, 'closing never refocuses the comment input');
  assert.deepEqual(completed, [true, false]);
});

test('comments Dialog forwards animation completion to the shared gate', () => {
  let dialog: any;
  const complete = () => {};
  const module = load('app/components/domain/post/comments/post-comments-dialog.tsx', {
    '~/components/ui/primitives/dialog': {
      Dialog: (props: any) => {
        dialog = props;
        return null;
      },
    },
    '~/lib/i18n': ui,
  });
  renderToStaticMarkup(
    React.createElement(module.PostCommentsDialog, {
      open: true,
      onOpenChange: () => {},
      onOpenChangeComplete: complete,
      composer: null,
      scrollRef: () => {},
      finalFocus: () => false,
      titleRef: { current: null },
      composerInputRef: { current: null },
    }),
  );
  assert.equal(dialog.onOpenChangeComplete, complete);
});
