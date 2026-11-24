import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import {
  directFailed,
  directPublished,
  type DirectStatus,
  hasSavedResult,
} from '~/lib/paid-services/direct';
import type { ServiceWorkspace } from '~/lib/paid-services/types';

// The shared payment asset selector imports its Vite stylesheet.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.endsWith('.css'))
      return { url: 'data:text/javascript,export default {}', shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
const { ServicePurchaseCard } = await import('./service-purchase-card');

const settled: DirectStatus = {
  paymentStatus: 'funded',
  requestId: 'request-1',
  orderId: 'order-1',
  statusUrl: '/api/x402/service-requests/request-1',
  runId: 'run-1',
  runStatus: 'succeeded',
  resultId: 'result-1',
  resultUrl: '/api/x402/service-requests/request-1/result',
  workspace: null,
};

const workspace: ServiceWorkspace = {
  id: 'run-1',
  runId: 'run-1',
  status: 'WORKING',
  deadlineAt: '2026-11-24T09:00:00Z',
  firstDispatchedAt: '2026-11-24T06:39:40Z',
  acceptedAt: '2026-11-24T06:39:41Z',
  startedAt: '2026-11-24T06:40:00Z',
  publishedAt: null,
  progressUpdatedAt: '2026-11-24T06:41:15Z',
  progressMessage: '가격 흐름을 분석하고 있어요.',
  revision: 4,
};

function card(status: DirectStatus, showPayment = false) {
  const failed = directFailed(status);
  return renderToStaticMarkup(
    <MemoryRouter>
      <ServicePurchaseCard
        language="ko"
        plans={[]}
        disabled={false}
        signedIn
        onSelect={() => {}}
        onNewRun={() => {}}
        showPayment={showPayment}
        stats={{ sampleCount: 24, averageSeconds: 522 }}
        direct={{
          status,
          pending: {
            orderId: status.orderId,
            requestId: status.requestId,
            planId: 'plan',
          },
          restored: true,
          saved: hasSavedResult(status),
          finished: failed || directPublished(status),
          failed,
          funded: status.paymentStatus === 'funded',
          locked: true,
          phase: null,
          error: '',
          progress: '결제 확인 중',
          checking: false,
          refresh: async () => {
            throw new Error('unexpected refresh');
          },
          run: async () => {},
          newRun: () => {},
          clearError: () => {},
        }}
      />
    </MemoryRouter>,
  );
}

test('funded legacy checkout shows production milestones and opens only its saved result', () => {
  const html = card(settled);
  assert.match(html, /<ol\b/);
  assert.match(html, /결과물이 완성됐어요/);
  assert.match(html, /href="\/services\/results\/result-1"/);
  assert.match(html, /새로 이용하기/);
  assert.doesNotMatch(html, /\/services\/workspaces\/|자동 환불/);
  const inaccessible = card({ ...settled, resultId: null, resultUrl: null });
  assert.match(inaccessible, /새로 이용하기/);
  assert.doesNotMatch(inaccessible, /href="\/services\/(results|workspaces)\//);
});

test('workspace checkout renders seller progress, actual update time and fulfillment facts until publication', () => {
  const active = card({
    ...settled,
    runStatus: 'running',
    resultId: null,
    resultUrl: null,
    workspace,
  });
  assert.equal(active.match(/<li\b/g)?.length, 5);
  assert.match(active, /aria-current="step"/);
  assert.match(active, /가격 흐름을 분석하고 있어요/);
  assert.ok(active.includes(workspace.progressUpdatedAt!));
  assert.ok(active.includes(workspace.deadlineAt));
  assert.match(active, /24건/);
  assert.doesNotMatch(active, /새로 이용하기|href="\/services\/workspaces/);
  const done = card({ ...settled, workspace: { ...workspace, status: 'PUBLISHED' } });
  assert.equal(done.match(/<li\b/g)?.length, 5);
  assert.match(done, /href="\/services\/workspaces\/run-1"/);
  assert.match(done, /새로 이용하기/);
  assert.doesNotMatch(done, /최근 작업 업데이트|href="\/services\/results/);
});

test('payment confirmation stays in step three even when a funded response already includes the workspace', () => {
  const html = card({ ...settled, workspace }, true);
  assert.match(html, /결제 완료/);
  assert.doesNotMatch(
    html,
    /가격 흐름을 분석하고 있어요|작업 기한|새로 이용하기|\/services\/workspaces/,
  );
});
