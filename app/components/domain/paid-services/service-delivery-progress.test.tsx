import assert from 'node:assert/strict';
import { test } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { ServiceWorkspace } from '~/lib/paid-services/types';

import {
  DeliveryFacts,
  DeliveryProgress,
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
