import { formatUnits } from 'viem';

import type { OrderDto } from './types';

const en = {
  orders: 'Purchases & Orders',
  history: 'Service activity',
  lastWork: 'Last update',
  deadlineExpired: 'Deadline passed',
  ordersIntro: 'Review your service payments and refund deadlines.',
  historyIntro: 'Check your service activity and open each workspace.',
  orderNumber: 'Order number',
  orderedAt: 'Ordered on',
  asset: 'Payment asset',
  network: 'Payment network',
  relatedOrder: 'Related order',
  readResult: 'View result',
  library: 'Saved results',
  recentRuns: 'Recent runs',
  recentHistory: 'Recent activity',
  viewAll: 'View all',
  allServices: 'All services',
  serviceHistory: 'Activity for this service',
  noServiceRuns: 'You haven’t used this service yet.',
  noRuns: 'You haven’t used any services yet.',
  trial: 'Free trial',
  paid: 'Paid use',
  stored: 'Saved to your library',
  more: 'Show more',
  noOrders: 'You have no service orders yet.',
  noResults: 'You have no saved results yet.',
  ordersCount: (n: number) => `${n} ${n === 1 ? 'order' : 'orders'}`,
  browse: 'Browse services',
  partialRefund: 'Partially refunded',
  refunded: 'Refunded',
  held: 'Refund under review',
  settled: 'Settled',
  open: 'Awaiting payment',
  paymentPending: 'Confirming payment',
  funded: 'Paid',
  canceled: 'Canceled',
  failed: 'Failed',
  expired: 'Expired',
  queued: 'Queued',
  processing: 'Running',
  reconciling: 'Checking status',
  validating: 'Checking result',
  cancelPending: 'Canceling',
  succeeded: 'Completed',
};
const ko: typeof en = {
  orders: '구매·주문 내역',
  history: '서비스 이용 내역',
  lastWork: '최근 작업',
  deadlineExpired: '기한 만료',
  ordersIntro: '주문한 서비스의 결제 상태와 환불 신청 기한을 확인하세요.',
  historyIntro: '이용한 서비스의 진행 상태를 확인하고 워크스페이스를 열어보세요.',
  orderNumber: '주문 번호',
  orderedAt: '주문 일시',
  asset: '결제 자산',
  network: '결제 네트워크',
  relatedOrder: '관련 주문',
  readResult: '실행 결과 보기',
  library: '저장된 결과',
  recentRuns: '최근 실행',
  recentHistory: '최근 이용 내역',
  viewAll: '전체보기',
  allServices: '전체 서비스 보기',
  serviceHistory: '이 서비스의 이용 내역',
  noServiceRuns: '아직 이 서비스를 이용한 내역이 없어요.',
  noRuns: '아직 이용한 서비스가 없어요.',
  trial: '무료 체험',
  paid: '유료 이용',
  stored: '내 보관함에 저장됨',
  more: '더 보기',
  noOrders: '아직 주문한 서비스가 없어요.',
  noResults: '아직 저장된 실행 결과가 없어요.',
  ordersCount: (n) => `주문 ${n}건`,
  browse: '서비스 둘러보기',
  partialRefund: '일부 환불',
  refunded: '환불 완료',
  held: '환불 검토 중',
  settled: '정산 완료',
  open: '결제 대기',
  paymentPending: '결제 확인 중',
  funded: '결제 완료',
  canceled: '취소됨',
  failed: '실패',
  expired: '만료됨',
  queued: '실행 대기',
  processing: '실행 중',
  reconciling: '상태 확인 중',
  validating: '결과 확인 중',
  cancelPending: '취소 중',
  succeeded: '실행 완료',
};
const ja: typeof en = {
  orders: '購入・注文履歴',
  history: 'サービス利用履歴',
  lastWork: '最終更新',
  deadlineExpired: '納品期限切れ',
  ordersIntro: '注文したサービスの支払い状況と返金申請期限を確認できます。',
  historyIntro: '利用したサービスの進行状況を確認し、ワークスペースを開けます。',
  orderNumber: '注文番号',
  orderedAt: '注文日時',
  asset: '決済資産',
  network: '決済ネットワーク',
  relatedOrder: '関連する注文',
  readResult: '実行結果を見る',
  library: '保存済みの結果',
  recentRuns: '最近の実行',
  recentHistory: '最近の利用履歴',
  viewAll: 'すべて見る',
  allServices: 'すべてのサービス',
  serviceHistory: 'このサービスの利用履歴',
  noServiceRuns: 'このサービスの利用履歴はまだありません。',
  noRuns: 'サービスの利用履歴はまだありません。',
  trial: '無料体験',
  paid: '有料利用',
  stored: 'ライブラリに保存済み',
  more: 'もっと見る',
  noOrders: 'サービスの注文はまだありません。',
  noResults: '保存された実行結果はまだありません。',
  ordersCount: (n) => `注文 ${n}件`,
  browse: 'サービスを探す',
  partialRefund: '一部返金済み',
  refunded: '返金済み',
  held: '返金審査中',
  settled: '精算済み',
  open: '支払い待ち',
  paymentPending: '支払い確認中',
  funded: '支払い済み',
  canceled: 'キャンセル済み',
  failed: '失敗',
  expired: '期限切れ',
  queued: '実行待ち',
  processing: '実行中',
  reconciling: '状態確認中',
  validating: '結果確認中',
  cancelPending: 'キャンセル中',
  succeeded: '実行完了',
};
export function buyerCopy(language: string) {
  return language.startsWith('ko') ? ko : language.startsWith('ja') ? ja : en;
}

export const terminalServiceRunStatuses = new Set([
  'SUCCEEDED',
  'FAILED',
  'FAILED_FINAL',
  'CANCELED',
  'CANCELLED',
]);

export function orderPrice(order: OrderDto) {
  return `${formatUnits(BigInt(order.priceAtomic), order.tokenDecimals ?? 18)} ${order.tokenSymbol ?? 'BOUT'}`;
}

export function orderLabel(order: OrderDto, language: string) {
  const copy = buyerCopy(language);
  const escrow = order.escrow;
  if (escrow) {
    const refunded = BigInt(escrow.refundedAtomic);
    if (refunded > 0n)
      return refunded >= BigInt(order.priceAtomic) ? copy.refunded : copy.partialRefund;
    if (escrow.holdStatus !== 'NONE') return copy.held;
    if (escrow.status === 'CLOSED' && BigInt(escrow.releasedAtomic) > 0n)
      return copy.settled;
  }
  switch (order.status) {
    case 'OPEN':
      return copy.open;
    case 'PAYMENT_PENDING':
      return copy.paymentPending;
    case 'FUNDED':
      return copy.funded;
    case 'CANCELED':
      return copy.canceled;
    case 'FAILED':
      return copy.failed;
    case 'EXPIRED':
      return copy.expired;
    default:
      return order.status;
  }
}
export function runLabel(status: string, language: string) {
  const copy = buyerCopy(language);
  switch (status) {
    case 'RESERVED':
    case 'QUEUED':
      return copy.queued;
    case 'DISPATCHING':
    case 'RUNNING':
      return copy.processing;
    case 'RECONCILING':
      return copy.reconciling;
    case 'VALIDATING':
      return copy.validating;
    case 'CANCEL_PENDING':
      return copy.cancelPending;
    case 'SUCCEEDED':
      return copy.succeeded;
    case 'FAILED':
      return copy.failed;
    case 'CANCELED':
      return copy.canceled;
    default:
      return status;
  }
}

export function canRequestRefund(order: OrderDto, now = Date.now()) {
  const escrow = order.escrow;
  return (
    order.status === 'FUNDED' &&
    !!escrow &&
    escrow.holdStatus === 'NONE' &&
    BigInt(escrow.releasedAtomic) === 0n &&
    BigInt(escrow.refundedAtomic) === 0n &&
    (!escrow.refundRequestUntil || Date.parse(escrow.refundRequestUntil) >= now)
  );
}
