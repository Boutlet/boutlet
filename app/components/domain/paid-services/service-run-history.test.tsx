import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import * as icons from 'lucide-react';
import * as react from 'react';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import * as router from 'react-router';
import ts from 'typescript';

import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { buyerCopy, runLabel } from '~/lib/paid-services/buyer';
import { serviceCopy } from '~/lib/paid-services/copy';
import { deliveryText, runLocation } from '~/lib/paid-services/delivery';
import type { RunDto } from '~/lib/paid-services/types';

import { WorkspaceStatusBadge } from './workspace-status-badge';

function render(runs: RunDto[], serviceId?: string, language = 'ko') {
  const modules: Record<string, unknown> = {
    react,
    'react/jsx-runtime': jsx,
    'react-router': router,
    'lucide-react': icons,
    '~/components/icons': {
      ActivityIcon: icons.Activity,
      ServiceResultIcon: icons.FileText,
    },
    '~/components/ui/primitives/button': {
      Button: ({ children }: any) => <button>{children}</button>,
    },
    '~/lib/paid-services/buyer': { buyerCopy, runLabel },
    '~/lib/paid-services/client': {},
    '~/lib/paid-services/copy': { serviceCopy },
    '~/lib/paid-services/delivery': { deliveryText, runLocation },
    '~/lib/date-time/client-date-time': { useClientDateTime },
    './workspace-status-badge': { WorkspaceStatusBadge },
    './workspace-thumbnail': {
      WorkspaceThumbnail: ({ thumbnail }: any) =>
        thumbnail ? <img src={thumbnail.url} alt="" /> : <span aria-hidden>icon</span>,
    },
    './buyer-history': {
      useBuyerPages: (
        path: string,
        initial: unknown,
        filter: { language: string; serviceId?: string },
      ) => {
        assert.equal(path, 'service-runs');
        assert.deepEqual(filter, { language, serviceId });
        return initial;
      },
      BuyerTime: ({ value }: any) => <time>{value}</time>,
      BuyerEmpty: ({ message }: any) => <p>{message}</p>,
    },
    './service-ui': {
      ServiceShell: ({ children, title }: any) => (
        <section>
          <h1>{title}</h1>
          {children}
        </section>
      ),
      ServiceError: () => null,
    },
    './service-widget': { serviceText: (text: any, language: string) => text[language] },
  };
  const compiled = ts.transpileModule(
    readFileSync(new URL('./service-run-history.tsx', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  );
  const exports: Record<string, any> = {};
  new Function('require', 'exports', compiled.outputText)((name: string) => {
    assert.ok(name in modules, name);
    return modules[name];
  }, exports);
  const Component = exports.FilteredServiceHistory;
  return renderToStaticMarkup(
    <router.MemoryRouter>
      <Component
        initial={{ items: runs, cursor: null }}
        language={language}
        serviceId={serviceId}
      />
    </router.MemoryRouter>,
  );
}

test('service activity lists each paid or trial workspace once and prefers workspace links over results', () => {
  const runs = [
    {
      id: 'run-paid',
      source: 'PAID',
      status: 'SUCCEEDED',
      resultId: 'result-paid',
      resultTitle: '시장 분석',
      previewText: '시장 흐름을 비교했습니다.',
      thumbnail: { fileId: 'cover', url: 'https://img.example/cover.jpg' },
      latestNote: { message: '최종 검토', createdAt: '2026-11-25T00:03:00Z' },
      serviceTitle: { ko: '서비스 A', en: 'Market analysis service' },
      workspace: {
        status: 'PUBLISHED',
        firstDispatchedAt: '2026-11-25T00:01:00Z',
        publishedAt: '2026-11-26T00:05:00Z',
      },
      createdAt: '2026-11-25T00:00:00Z',
    },
    {
      id: 'run-trial',
      source: 'TRIAL',
      status: 'RUNNING',
      resultId: null,
      serviceTitle: { ko: '서비스 B' },
      workspace: { status: 'WORKING' },
      createdAt: '2026-11-24T00:00:00Z',
    },
  ] as RunDto[];
  const html = render(runs);
  assert.match(html, /서비스 이용 내역/);
  assert.equal(html.match(/<li>/g)?.length, 2);
  assert.match(html, /<img src="https:\/\/img.example\/cover.jpg"/);
  assert.match(html, /시장 흐름을 비교했습니다/);
  assert.match(html, /최종 검토/);
  assert.match(html, /dateTime="2026-11-25T00:01:00Z"/i);
  assert.match(html, /dateTime="2026-11-26T00:05:00Z"/i);
  assert.match(html, /최근 작업/);
  assert.match(html, /진행 중/);
  assert.match(html, /href="\/services\/workspaces\/run-paid"/);
  assert.match(html, /href="\/services\/workspaces\/run-trial"/);
  assert.doesNotMatch(html, /href="\/services\/results\/result-paid"/);
  assert.match(html, /무료 체험/);
  assert.match(html, /유료 이용/);
  assert.doesNotMatch(html, /전체 서비스 보기/);
  assert.match(render(runs, 'service-one'), /전체 서비스 보기/);
  const english = render(runs, undefined, 'en');
  assert.match(english, /Market analysis service/);
  assert.match(english, /시장 분석/);
  assert.match(english, /시장 흐름을 비교했습니다/);
});

test('empty service activity has its own empty message', () => {
  assert.match(render([]), /아직 이용한 서비스가 없어요/);
});
