import { uiLanguage } from '~/lib/i18n/translate';

import type { ServiceWorkspace } from './types';

const labels = {
  payment: ['결제 진행', 'Payment progress', '決済の進行状況'],
  work: ['결과물 제작', 'Delivery progress', '成果物の制作'],
  signature: ['지갑 서명', 'Wallet signature', 'ウォレット署名'],
  submitted: ['거래 제출', 'Submitted', '取引送信'],
  mined: ['입금 확인', 'Deposit detected', '入金確認'],
  paid: ['결제 완료', 'Payment confirmed', '決済完了'],
  REQUESTED: ['판매자에게 요청 중', 'Sending the request', '販売者へ依頼中'],
  ACCEPTED: ['판매자가 요청을 접수했어요', 'Request accepted', '依頼を受け付けました'],
  STARTED: ['판매자가 작업을 시작했어요', 'Work started', '制作を開始しました'],
  WORKING: ['결과물을 제작하고 있어요', 'Work in progress', '成果物を制作中です'],
  PUBLISHED: ['결과물이 완성됐어요', 'Your result is ready', '成果物が完成しました'],
  FAILED: ['작업을 완료하지 못했어요', 'Delivery failed', '制作を完了できませんでした'],
  EXPIRED: ['작업 기한이 지났어요', 'Delivery deadline passed', '納品期限を過ぎました'],
  requested: ['요청', 'Request', '依頼'],
  accepted: ['접수', 'Accepted', '受付'],
  started: ['착수', 'Started', '着手'],
  working: ['작업 중', 'In progress', '制作中'],
  published: ['완성', 'Delivered', '完成'],
  workspace: ['내 워크스페이스', 'My workspace', 'マイワークスペース'],
  open: ['워크스페이스 열기', 'Open workspace', 'ワークスペースを開く'],
  again: ['새로 이용하기', 'Start a new request', '新たに利用する'],
  deadline: ['작업 기한', 'Delivery deadline', '納品期限'],
  average: ['평균 작업 시간', 'Average delivery time', '平均制作時間'],
  averagePending: [
    '아직 평균을 집계하고 있어요',
    'Collecting delivery times',
    '平均時間を集計中です',
  ],
  refundNote: [
    '기한 안에 완성되지 않으면 결제 지갑으로 전액 자동 환불돼요.',
    'If delivery misses the deadline, the full payment is automatically refunded to your wallet.',
    '期限内に完成しなかった場合は、決済ウォレットに全額自動返金されます。',
  ],
  trialNote: [
    '기한 안에 완성되지 않으면 체험 횟수가 복원돼요.',
    'If delivery misses the deadline, your trial use is restored.',
    '期限内に完成しなかった場合は、体験回数が戻ります。',
  ],
  refundPending: ['자동 환불 중', 'Automatic refund pending', '自動返金処理中'],
  refundReceipt: ['환불 거래 내역', 'Refund receipt', '返金取引の記録'],
  refunded: ['환불 완료', 'Payment refunded', '返金完了'],
  policy: ['완성 후 환불 정책', 'Refund policy after delivery', '納品後の返金ポリシー'],
  placeholder: [
    '완성 후 환불에 동의하는 경우를 설명해 주세요. 예: 요청과 다른 종목을 분석한 경우',
    'Describe when you offer a refund after delivery. For example, the report covers the wrong asset.',
    '納品後に返金する条件を記入してください。例：依頼と異なる銘柄のレポートを作成した場合',
  ],
  deliveryMinutes: ['작업 기한 (분)', 'Delivery deadline (minutes)', '納品期限（分）'],
  deadlineHelp: [
    '결제 후 최대 7일(10,080분)까지 설정할 수 있어요.',
    'Allow up to 7 days (10,080 minutes) from payment.',
    '決済から最大7日（10,080分）まで設定できます。',
  ],
  v2: ['워크스페이스에 결과물 납품', 'Deliver to a workspace', 'ワークスペースに納品'],
  v2Help: [
    '판매자 API가 요청을 영구 저장하고 워크스페이스에 초안과 완성본을 전송해요.',
    'Your API must durably accept requests and send drafts and final results to the workspace.',
    '販売者APIは依頼を永続化し、下書きと完成版をワークスペースに送信します。',
  ],
  paidResult: ['유료 서비스 결과물', 'Paid service delivery', '有料サービスの成果物'],
  trialResult: ['무료 체험 결과물', 'Free trial delivery', '無料体験の成果物'],
  draftExample: [
    '워크스페이스 초안 예시',
    'Workspace draft example',
    'ワークスペースの下書き例',
  ],
  statusHelp: [
    '요청을 저장한 뒤 즉시 접수 응답을 보내세요. 작업 진행 상태, 마크다운 초안과 최종 게시는 요청에 포함된 워크스페이스 API로 전송하세요.',
    'Persist the request before acknowledging it. Send progress, Markdown drafts and publication to the workspace API provided with the request.',
    '依頼を永続化してから受付応答を返してください。進捗、Markdownの下書き、最終公開は依頼に含まれるワークスペースAPIに送信します。',
  ],
  history: ['작업 이력', 'Delivery history', '作業履歴'],
  resultUnavailable: [
    '이 결과물의 열람 기간이 끝났어요.',
    'The access period for this result has ended.',
    'この成果物の閲覧期間は終了しました。',
  ],
  waiting: [
    '완성본은 이곳에서 확인할 수 있어요.',
    'Your finished delivery will appear here.',
    '完成した成果物はこちらで確認できます。',
  ],
} as const;
export function deliveryText(language: string) {
  const index = { ko: 0, en: 1, ja: 2 }[uiLanguage(language)];
  return (key: keyof typeof labels) => labels[key][index];
}
export function deliveryDuration(seconds: number, language: string) {
  const locale = uiLanguage(language);
  const parts: string[] = [];
  let rest = Math.max(0, Math.round(seconds));
  for (const [unit, scale] of [
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
    ['second', 1],
  ] as const) {
    const n = Math.floor(rest / scale);
    if (n || (unit === 'second' && !parts.length))
      parts.push(
        new Intl.NumberFormat(locale, {
          style: 'unit',
          unit,
          unitDisplay: 'short',
        }).format(n),
      );
    rest %= scale;
    if (parts.length === 2) break;
  }
  return parts.join(' ');
}
export const workspaceTerminal = (workspace?: ServiceWorkspace | null) =>
  !!workspace && ['PUBLISHED', 'EXPIRED', 'FAILED'].includes(workspace.status);
export function runLocation(run: {
  id: string;
  resultId?: string | null;
  workspace?: ServiceWorkspace | null;
}) {
  if (run.workspace) return '/services/workspaces/' + run.id;
  return run.resultId ? '/services/results/' + run.resultId : '/services/runs/' + run.id;
}
