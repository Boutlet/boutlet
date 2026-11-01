import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import * as icons from 'lucide-react';
import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { cn } from 'tailwind-variants';
import ts from 'typescript';

import * as googleWorkspaceUrl from '~/common/utils/google-workspace-url';
import * as notionUrl from '~/common/utils/notion-url';
import * as youtubeUrl from '~/common/utils/youtube-url';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import * as i18n from '~/lib/i18n';

/** Render production viewer markup after queue admission; real SSR tests use the real hook. */
export function admittedIframeComponent<T>(
  file: URL,
  status: 'loading' | 'loaded' | 'failed' = 'loading',
  onLoadOptions?: (options: { lazy?: boolean; src?: string }) => void,
): T {
  const source = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const mocks: Record<string, unknown> = {
    react: React,
    'react/jsx-runtime': jsxRuntime,
    'lucide-react': icons,
    'tailwind-variants': { cn },
    '~/common/utils/google-workspace-url': googleWorkspaceUrl,
    '~/common/utils/notion-url': notionUrl,
    '~/common/utils/youtube-url': youtubeUrl,
    '~/components/ui/primitives/button': { Button },
    '~/components/ui/primitives/skeleton': { Skeleton },
    '~/lib/i18n': i18n,
    '../iframe-embed/use-embed-retention': { useEmbedRetention() {} },
    '../iframe-embed/use-iframe-load': {
      useIframeLoad: (_target: unknown, options: { lazy?: boolean; src?: string }) => {
        onLoadOptions?.(options);
        return {
          started: status !== 'failed',
          loaded: status === 'loaded',
          failed: status === 'failed',
          generation: 1,
          onLoad() {},
          onError() {},
          retry() {},
        };
      },
    },
  };
  const module = { exports: {} };
  new Function('require', 'module', 'exports', source)(
    (name: string) => {
      assert.ok(
        Object.hasOwn(mocks, name),
        `Unexpected iframe component dependency: ${name}`,
      );
      return mocks[name];
    },
    module,
    module.exports,
  );
  return module.exports as T;
}
