import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { ServiceWorkspace } from '~/lib/paid-services/types';

import {
  DeliveryFacts,
  DeliveryProgress,
  DeliveryProgressContent,
  PaymentProgress,
} from './service-delivery-progress';

const workspace: ServiceWorkspace = {
  id: 'sample-run',
  runId: 'sample-run',
  status: 'REQUESTED',
  deadlineAt: '2026-12-01T00:00:00Z',
  firstDispatchedAt: null,
  acceptedAt: null,
  startedAt: null,
  publishedAt: null,
  progressMessage: null,
  revision: 0,
};
function renderWork(
  status: ServiceWorkspace['status'],
  mode: 'DIRECT' | 'TRIAL' | 'PAID' = 'DIRECT',
  refundStatus?: string,
  progressUpdatedAt?: string,
) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <DeliveryProgress
        workspace={{ ...workspace, status, progressUpdatedAt }}
        mode={mode}
        language="ko"
        refundStatus={refundStatus}
        stats={{ sampleCount: 3, averageSeconds: 7 }}
        onAgain={() => {}}
      />
    </MemoryRouter>,
  );
}
test('the payment checkpoint is independent of an accepted seller job', () => {
  const html = renderToStaticMarkup(
    <PaymentProgress language="ko" stage={2} message="입금 확인" />,
  );
  assert.match(html, /aria-current="step"/);
  assert.match(html, /입금 확인/);
  assert.match(html, /animate-spin/);
  assert.doesNotMatch(html, /판매자가 요청을 접수/);
});
test('in-progress deliveries display the timeline without a trailing spinner', () => {
  const legacy = renderToStaticMarkup(
    <MemoryRouter>
      <DeliveryProgress mode="DIRECT" language="ko" runStatus="RUNNING" />
    </MemoryRouter>,
  );
  const progressUpdatedAt = '2026-11-25T03:00:00Z';
  const workspace = renderWork('WORKING', 'DIRECT', undefined, progressUpdatedAt);

  for (const html of [legacy, workspace]) {
    assert.match(html, /진행 중/);
    assert.doesNotMatch(html, /작성 중|animate-spin/);
  }
  assert.ok(workspace.includes(progressUpdatedAt));
  assert.match(workspace, /최근 작업 업데이트/);
});
test('accepted work shows deadline and pending sample collection; completion opens the private workspace', () => {
  const accepted = renderWork('ACCEPTED');
  assert.match(accepted, /판매자가 요청을 접수/);
  assert.match(accepted, /2026-12-01/);
  assert.match(accepted, /아직 평균을 집계/);
  assert.doesNotMatch(accepted, /href="\/services\/workspaces/);
  const published = renderWork('PUBLISHED');
  assert.match(published, /href="\/services\/workspaces\/sample-run"/);
  assert.match(published, /새로 이용하기/);
});
test('a missed deadline displays the actual refund state only for direct payments', () => {
  assert.match(renderWork('EXPIRED', 'DIRECT', 'pending'), /자동 환불 중/);
  assert.match(renderWork('EXPIRED', 'DIRECT', 'refunded'), /환불 완료/);
  assert.doesNotMatch(renderWork('EXPIRED', 'TRIAL'), /환불/);
  assert.doesNotMatch(renderWork('EXPIRED', 'PAID'), /자동 환불/);
});

const sellerMessage = 'BTC 거래량을 집계하고 있어요.';
const sellerUpdate = '2026-11-25T03:00:00Z';

function renderSnapshot(
  status: ServiceWorkspace['status'],
  mode: 'DIRECT' | 'TRIAL' | 'PAID',
  deadlinePassed: boolean,
  runStatus = 'reconciling',
  refundStatus?: string,
) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <DeliveryProgressContent
        language="ko"
        mode={mode}
        workspace={{
          ...workspace,
          status,
          progressMessage: sellerMessage,
          progressUpdatedAt: sellerUpdate,
        }}
        runStatus={runStatus}
        refundStatus={refundStatus}
        deadlinePassed={deadlinePassed}
      />
    </MemoryRouter>,
  );
}

test('reconciliation checks seller receipt only before the workspace is accepted', () => {
  const requested = renderSnapshot('REQUESTED', 'DIRECT', false);
  assert.match(requested, /판매자 접수 여부를 확인/);
  assert.doesNotMatch(
    requested,
    /판매자에게 요청 중|판매자의 접수를 기다리고|최근 작업 업데이트/,
  );
  assert.ok(!requested.includes(sellerMessage));
  for (const status of ['ACCEPTED', 'STARTED', 'WORKING'] as const) {
    const accepted = renderSnapshot(status, 'DIRECT', false);
    assert.doesNotMatch(accepted, /판매자 접수 여부를 확인/);
    assert.ok(accepted.includes(sellerMessage));
    assert.ok(accepted.includes(sellerUpdate));
  }
});

test('an elapsed workspace deadline checks delivery and only direct payments mention a refund', () => {
  for (const mode of ['DIRECT', 'TRIAL', 'PAID'] as const) {
    const overdue = renderSnapshot('REQUESTED', mode, true);
    assert.match(overdue, /작업 기한이 지났어요/);
    assert.match(overdue, /결과물 완성 여부/);
    assert.doesNotMatch(
      overdue,
      /판매자 접수 여부|자동 환불|환불 완료|최근 작업 업데이트/,
    );
    assert.doesNotMatch(overdue, /aria-current="step"/);
    assert.ok(!overdue.includes(sellerMessage));
    if (mode === 'DIRECT') assert.match(overdue, /환불 상태를 확인/);
    else assert.doesNotMatch(overdue, /환불/);
  }
  const working = renderSnapshot('WORKING', 'DIRECT', true, 'running');
  assert.match(working, /완성 여부와 환불 상태를 확인/);
  assert.doesNotMatch(working, /결과물을 제작하고 있어요/);
});

test('terminal delivery and recorded refunds take precedence over a stale workspace or timer', () => {
  assert.match(renderSnapshot('PUBLISHED', 'DIRECT', true), /결과물이 완성됐어요/);
  assert.match(
    renderSnapshot('REQUESTED', 'DIRECT', true, 'failed'),
    /작업을 완료하지 못했어요/,
  );
  assert.doesNotMatch(renderSnapshot('FAILED', 'DIRECT', true), /완성 여부와 환불 상태/);
  assert.doesNotMatch(renderWork('EXPIRED', 'DIRECT'), /자동 환불 중|환불 완료/);
  for (const [state, message] of [
    ['pending', '자동 환불 중'],
    ['refunded', '환불 완료'],
  ] as const) {
    const html = renderSnapshot('WORKING', 'DIRECT', true, 'reconciling', state);
    assert.ok(html.includes(message));
    assert.doesNotMatch(html, /완성 여부와 환불 상태/);
  }
});

test('a terminal funded workspace awaiting refund records explains the status check', () => {
  for (const status of ['FAILED', 'EXPIRED'] as const) {
    const funded = renderWork(status, 'DIRECT');
    assert.match(funded, /환불 상태를 확인하고 있어요/);
    assert.doesNotMatch(funded, /자동 환불 중|환불 완료/);
    assert.doesNotMatch(renderWork(status, 'TRIAL'), /환불/);
    assert.doesNotMatch(renderWork(status, 'PAID'), /환불/);
    assert.doesNotMatch(renderWork(status, 'DIRECT', 'refunded'), /환불 상태를 확인/);
  }
});

test('server markup for hydration is independent of crossing the signed deadline', (t) => {
  const at = Date.parse(workspace.deadlineAt);
  t.mock.timers.enable({ apis: ['Date'], now: at - 1 });
  const before = renderWork('WORKING');
  t.mock.timers.setTime(at + 1);
  assert.equal(renderWork('WORKING'), before);
});

test('delivery deadlines are shown in one exact unit', () => {
  for (const [seconds, expected] of [
    [30 * 60, '30분'],
    [142 * 60, '142분'],
    [2 * 3600, '2시간'],
    [3 * 86400, '3일'],
  ] as const) {
    const html = renderToStaticMarkup(<DeliveryFacts language="ko" seconds={seconds} />);
    assert.ok(html.includes(expected));
  }
});
