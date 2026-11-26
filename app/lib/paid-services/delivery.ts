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
  working: ['진행 중', 'In progress', '制作中'],
  published: ['완성', 'Delivered', '完成'],
  trial: ['무료 체험', 'Free trial', '無料体験'],
  pass: ['이용권 사용', 'Service pass', '利用券を使用'],
  requestedDetail: [
    '판매자의 접수를 기다리고 있어요.',
    'Waiting for the seller to accept your request.',
    '販売者による受付を待っています。',
  ],
  acceptedDetail: [
    '판매자가 작업을 시작하면 알려드릴게요.',
    'This card will update when the seller starts work.',
    '販売者が制作を開始すると、ここに表示されます。',
  ],
  startedDetail: [
    '판매자가 요청 내용을 바탕으로 결과물을 준비하고 있어요.',
    'The seller is preparing your delivery using your input.',
    '販売者が依頼内容に沿って成果物を準備しています。',
  ],
  workingDetail: [
    '완성되면 여기에서 결과물을 열 수 있어요.',
    'You can open the finished delivery here when it is ready.',
    '完成すると、ここから成果物を開けます。',
  ],
  publishedDetail: [
    '완성된 결과물을 내 워크스페이스에 저장했어요.',
    'Your finished delivery is saved in your workspace.',
    '完成した成果物をマイワークスペースに保存しました。',
  ],
  savedDetail: [
    '완성된 결과물을 저장했어요.',
    'Your finished result has been saved.',
    '完成した成果物を保存しました。',
  ],
  receiptCheck: [
    '판매자 접수 여부를 확인하고 있어요',
    'Checking whether the seller received your request',
    '販売者が依頼を受け付けたか確認中です',
  ],
  refundCheck: [
    '환불 상태를 확인하고 있어요.',
    'Checking the refund status.',
    '返金状況を確認しています。',
  ],
  deliveryRefundCheck: [
    '결과물 완성 여부와 환불 상태를 확인하고 있어요.',
    'Checking the delivery and refund status.',
    '納品状況と返金状況を確認しています。',
  ],
  deliveryCheck: [
    '결과물 완성 여부를 확인하고 있어요.',
    'Checking the delivery status.',
    '納品状況を確認しています。',
  ],
  statusCheck: [
    '요청 상태를 확인하고 있어요',
    'Checking your request',
    '依頼の状況を確認中です',
  ],
  validating: ['결과물을 확인하고 있어요', 'Validating the result', '成果物を確認中です'],
  cancelPending: [
    '취소 요청을 확인하고 있어요',
    'Confirming cancellation',
    'キャンセル依頼を確認中です',
  ],
  canceled: ['요청이 취소됐어요', 'Request canceled', '依頼がキャンセルされました'],
  noResult: [
    '열 수 있는 결과물이 없어요.',
    'There is no result available to open.',
    '閲覧できる成果物はありません。',
  ],
  openResult: ['결과물 열기', 'Open result', '成果物を開く'],
  latestUpdate: ['최근 작업 업데이트', 'Last progress update', '直近の進捗更新'],
  noDeadline: ['별도 안내 없음', 'Not specified', '指定なし'],
  noAverage: ['집계 내역 없음', 'No data yet', '集計データなし'],
  recentSamples: ['최근 {count}건', '{count} recent runs', '直近{count}件'],
  workspace: ['내 워크스페이스', 'My workspace', 'マイワークスペース'],
  open: ['워크스페이스 열기', 'Open workspace', 'ワークスペースを開く'],
  again: ['새로 이용하기', 'Start a new request', '新たに利用する'],
  workDuration: ['완료까지 걸린 시간', 'Work duration', '作業時間'],
  scheduledDeadline: ['작업 기한', 'Scheduled deadline', '作業期限（予定）'],
  underOneSecond: ['1초 미만', 'Less than 1 second', '1秒未満'],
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
  deadlineUnit: ['단위', 'Unit', '単位'],
  deadlineAmount: ['기간', 'Duration', '期間'],
  minute: ['분', 'Minutes', '分'],
  hour: ['시간', 'Hours', '時間'],
  day: ['일', 'Days', '日'],
  deadlinePreview: [
    '결제 후 {duration} 이내',
    'Within {duration} of payment',
    '決済から{duration}以内',
  ],
  deadlineHelp: [
    '최대 7일까지 설정할 수 있어요. 기한 내에 결과물이 완성되지 않으면 결제 금액이 자동으로 환불돼요.',
    'Set a deadline of up to 7 days. The payment is automatically refunded if the work is not completed by the deadline.',
    '期限は最長7日まで設定できます。期限までに成果物が完成しなければ、決済金額は自動で返金されます。',
  ],
  invalidDeadline: [
    '작업 기한을 1분부터 7일까지 정수로 입력해 주세요.',
    'Enter a whole number for a deadline between 1 minute and 7 days.',
    '納品期限を1分以上7日以内の整数で入力してください。',
  ],
  legacyDraft: [
    '이 초안은 기존 납품 방식으로 저장됐어요. 판매자 센터에서 워크스페이스 납품으로 새 버전을 만들어 주세요.',
    'This draft uses the previous delivery method. Create a version with workspace delivery in the seller center.',
    'この下書きは以前の納品方式で保存されています。販売者センターでワークスペースに納品するバージョンを作成してください。',
  ],
  paidResult: ['유료 서비스 결과물', 'Paid service delivery', '有料サービスの成果物'],
  trialResult: ['무료 체험 결과물', 'Free trial delivery', '無料体験の成果物'],
  draftExample: [
    '워크스페이스 초안 예시',
    'Workspace draft example',
    'ワークスペースの下書き例',
  ],
  statusHelp: [
    '저장된 작업 상태를 반환하고 새 워크스페이스 토큰이 오면 같은 작업에 적용하세요.',
    'Return the saved job status. Apply any refreshed workspace token to the same job.',
    '保存したジョブの状態を返し、新しいトークンを受け取った場合は同じジョブに適用してください。',
  ],
  orderHistory: ['주문 내역', 'Order details', '注文履歴'],
  moreActions: ['더보기', 'More actions', 'その他'],
  completedAgo: ['{time} 완성', 'Completed {time}', '{time}に完成'],
  updatedAgo: ['{time} 업데이트', 'Updated {time}', '{time}に更新'],
  earlierHistory: ['이전 이력 보기', 'Show earlier activity', '以前の履歴を表示'],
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
export const deliveryDeadlineUnits = { minute: 60, hour: 3600, day: 86400 } as const;
export const maxDeliveryDeadlineSeconds = 7 * deliveryDeadlineUnits.day;
export type DeliveryDeadlineUnit = keyof typeof deliveryDeadlineUnits;

export function isValidDeliveryDeadline(seconds: number) {
  return (
    Number.isInteger(seconds) &&
    seconds >= deliveryDeadlineUnits.minute &&
    seconds <= maxDeliveryDeadlineSeconds &&
    seconds % deliveryDeadlineUnits.minute === 0
  );
}

export function isDeliveryDeadlineUnit(value: unknown): value is DeliveryDeadlineUnit {
  return typeof value === 'string' && Object.hasOwn(deliveryDeadlineUnits, value);
}

export function inferDeliveryDeadlineUnit(seconds: number): DeliveryDeadlineUnit {
  if (seconds > 0 && seconds % deliveryDeadlineUnits.day === 0) return 'day';
  if (seconds > 0 && seconds % deliveryDeadlineUnits.hour === 0) return 'hour';
  return 'minute';
}

export function deliveryDeadlineDuration(seconds: number, language: string) {
  const unit = inferDeliveryDeadlineUnit(seconds);
  return new Intl.NumberFormat(uiLanguage(language), {
    style: 'unit',
    unit,
    unitDisplay: 'long',
  }).format(seconds / deliveryDeadlineUnits[unit]);
}

export function deliveryDuration(seconds: number, language: string, maxUnits = 2) {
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
    if (parts.length === maxUnits) break;
  }
  return parts.join(' ');
}

export function workspaceWorkDuration(
  work: Pick<ServiceWorkspace, 'status' | 'firstDispatchedAt' | 'publishedAt'>,
  language: string,
) {
  if (work.status !== 'PUBLISHED' || !work.firstDispatchedAt || !work.publishedAt)
    return null;
  const elapsedMs = Date.parse(work.publishedAt) - Date.parse(work.firstDispatchedAt);
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return null;
  if (elapsedMs < 1000) return deliveryText(language)('underOneSecond');
  return deliveryDuration(Math.floor(elapsedMs / 1000), language, 4);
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
