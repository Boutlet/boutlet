import { formatUnits } from 'viem';

import { Network } from '~/common/network';
import { formatPaywallAmount } from '~/components/domain/post/paywall/paywall-reader-copy';
import { paywallTransactionHref } from '~/components/domain/post/renderer/components/paywall-access-model';
import type { I18nText, ServiceWorkspace } from '~/lib/paid-services/types';

export type PurchaseKind = 'sections' | 'services';
export type PurchaseStatus =
  | 'PAID'
  | 'PAYMENT_PENDING'
  | 'REFUND_REVIEW'
  | 'REFUND_PENDING'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED'
  | 'FAILED';
export type RefundReason =
  | 'AVAILABLE'
  | 'NOT_FUNDED'
  | 'FUNDS_UNAVAILABLE'
  | 'ALREADY_REFUNDED'
  | 'SETTLED'
  | 'WINDOW_CLOSED'
  | 'REVIEW_PENDING'
  | 'REFUND_PENDING'
  | 'SETTLEMENT_PENDING'
  | 'STATE_CHECK_REQUIRED';
export interface PurchaseDelivery {
  status: ServiceWorkspace['status'] | 'PAYMENT_PENDING' | 'UNAVAILABLE';
  workspaceId: string | null;
  resultId: string | null;
  resultTitle: string | null;
  deadlineAt: string | null;
  progressUpdatedAt: string | null;
  publishedAt: string | null;
  finalizing: boolean;
}
export interface PurchaseDto {
  id: string;
  kind: PurchaseKind;
  paidAt: string;
  createdAt: string;
  title: I18nText | null;
  sellerName: string | null;
  requestSymbol?: string | null;
  product?: { serviceId: string } | { postId: string; paywallKey: string } | null;
  delivery?: PurchaseDelivery;
  requestFields?: Array<{
    key: string;
    label: string;
    labelTranslations?: I18nText;
    value: string | number | boolean;
  }> | null;
  status: PurchaseStatus;
  priceAtomic: string;
  tokenSymbol: string;
  tokenDecimals: number;
  chainId: number | null;
  network: string;
  payerAddress: string | null;
  txHash: string | null;
  refundedAt?: string | null;
  refundReason?: string | null;
  refundReasonCode?: string | null;
  refundTxHash?: string | null;
  escrow?: {
    status: string;
    releasedAtomic: string;
    refundedAtomic: string;
    refundRequestUntil: string | null;
    checkedAt: string | null;
  } | null;
  refundEligibility?: {
    allowed: boolean;
    reason: RefundReason;
    deadline: string | null;
  } | null;
  refundPolicy?: I18nText | null;
}

const en = {
  title: 'Purchases & Orders',
  intro: 'Review your paid section and service payments.',
  details: 'Payment details',
  section: 'Paid section',
  service: 'Paid service',
  unavailableTitle: 'Unavailable product',
  seller: 'Seller',
  amount: 'Payment amount',
  number: 'Payment ID',
  paidAt: 'Payment date',
  requestedAt: 'Requested on',
  network: 'Network',
  wallet: 'Payment wallet',
  copyWallet: 'Copy wallet address',
  openService: 'View service',
  openSection: 'View paid section',
  requestDetails: 'Request details',
  requestUnavailable: 'The original request is unavailable.',
  requestEmpty: 'No request fields were submitted.',
  emptyValue: 'Empty',
  delivery: {
    title: 'Workspace',
    waiting: 'Awaiting acceptance',
    awaitingPayment: 'Delivery starts once payment is confirmed.',
    failed: 'Delivery failed',
    expired: 'Deadline missed',
    unavailable: 'Unavailable',
    unavailableDetail: 'No delivery information is available for this payment.',
    finalizing: 'Preparing result',
    finalizingDetail: 'The completed result is being prepared for viewing.',
    publishedAt: 'Completed on',
    viewResult: 'View result',
    openWorkspace: 'Go to workspace',
  },
  transaction: 'Transaction',
  copyTransaction: 'Copy transaction hash',
  copied: 'Copied',
  openExplorer: 'Open transaction in explorer',
  escrow: 'Funds status',
  held: 'Held in escrow',
  settled: 'Paid out to seller',
  checking: 'Checking settlement status',
  refundDeadline: 'Refund request deadline',
  refundedAmount: 'Refunded amount',
  refundedAt: 'Refund date',
  refundTransaction: 'Refund transaction',
  refundedReason: 'Refund reason',
  refundCauses: {
    DELIVERY_DEADLINE_EXCEEDED: 'The delivery deadline was missed.',
    SERVICE_DELIVERY_FAILED: 'The service could not deliver the result.',
    REFUND_APPROVED: 'Refund approved.',
  } as Record<string, string>,
  refund: 'Request refund',
  refundUnavailable: 'Refund unavailable',
  policy: 'Seller refund criteria at purchase',
  reason: 'Reason for request',
  reasonPlaceholder: 'Explain why you are requesting a refund.',
  refundHelp:
    'Your request will be reviewed. If approved, the refund will be returned to the wallet used for payment.',
  refundSent: 'Your refund request was received. You can check its status here.',
  cancel: 'Cancel',
  submit: 'Submit refund request',
  sending: 'Submitting…',
  refresh: 'Refresh status',
  refreshFailed: 'Could not load the latest status. Please try again.',
  failed: 'Could not complete the request. Please try again.',
  eligibilityChanged: 'The refund status has changed. Check the latest payment status.',
  more: 'Load more',
  loading: 'Loading…',
  empty: 'You have no purchases or orders yet.',
  browse: 'Browse Outlet',
  newest: 'Newest payments first',
  count: (n: number) => `${n} ${n === 1 ? 'payment' : 'payments'}`,
  status: {
    PAID: 'Payment complete',
    PAYMENT_PENDING: 'Confirming payment',
    REFUND_REVIEW: 'Refund under review',
    REFUND_PENDING: 'Refund processing',
    REFUNDED: 'Refunded',
    PARTIALLY_REFUNDED: 'Partially refunded',
    FAILED: 'Payment failed',
  } satisfies Record<PurchaseStatus, string>,
  refundReason: {
    AVAILABLE: 'You can request a refund within the refund window.',
    NOT_FUNDED: 'A refund can be requested after payment is confirmed.',
    FUNDS_UNAVAILABLE: 'No refundable funds are available.',
    ALREADY_REFUNDED: 'This payment has already been refunded.',
    SETTLED: 'This payment has been paid out to the seller.',
    WINDOW_CLOSED: 'The refund request deadline has passed.',
    REVIEW_PENDING: 'Your refund request is under review.',
    REFUND_PENDING: 'A refund is being processed. No additional request is needed.',
    SETTLEMENT_PENDING: 'Settlement is in progress. A refund cannot be requested now.',
    STATE_CHECK_REQUIRED:
      'Refund availability will be shown after the settlement status is checked.',
  } satisfies Record<RefundReason, string>,
};
type PurchaseCopy = typeof en;
const ko: PurchaseCopy = {
  title: '구매·주문 내역',
  intro: '유료 구간과 유료 서비스의 결제 내역을 확인하세요.',
  details: '결제 상세',
  section: '유료 구간',
  service: '유료 서비스',
  unavailableTitle: '확인할 수 없는 상품',
  seller: '판매자',
  amount: '결제 금액',
  number: '결제 아이디',
  paidAt: '결제 일시',
  requestedAt: '요청 일시',
  network: '네트워크',
  wallet: '결제 지갑',
  copyWallet: '지갑 주소 복사',
  openService: '서비스로 이동',
  openSection: '유료 구간으로 이동',
  requestDetails: '요청 사항',
  requestUnavailable: '요청 내용을 확인할 수 없어요.',
  requestEmpty: '입력한 요청 사항이 없어요.',
  emptyValue: '빈 값',
  delivery: {
    title: '워크스페이스',
    waiting: '접수 대기',
    awaitingPayment: '결제가 확인되면 제작 요청이 시작돼요.',
    failed: '제작 실패',
    expired: '기한 초과',
    unavailable: '확인 불가',
    unavailableDetail: '이 결제 건의 결과물 정보를 확인할 수 없어요.',
    finalizing: '완성본 확인 중',
    finalizingDetail: '완성된 결과물을 열 수 있도록 준비하고 있어요.',
    publishedAt: '완성 일시',
    viewResult: '결과물 보기',
    openWorkspace: '워크스페이스 이동',
  },
  transaction: '트랜잭션',
  copyTransaction: '트랜잭션 해시 복사',
  copied: '복사했어요',
  openExplorer: '탐색기에서 트랜잭션 보기',
  escrow: '결제금 보관 상태',
  held: '에스크로 보관 중',
  settled: '판매자 정산 완료',
  checking: '정산 상태 확인 중',
  refundDeadline: '환불 신청 기한',
  refundedAmount: '환불 금액',
  refundedAt: '환불 일시',
  refundTransaction: '환불 트랜잭션',
  refundedReason: '환불 사유',
  refundCauses: {
    DELIVERY_DEADLINE_EXCEEDED: '작업 기한 내 결과물 미완성',
    SERVICE_DELIVERY_FAILED: '결과물을 제공하지 못해 환불',
    REFUND_APPROVED: '환불 승인',
  },
  refund: '환불 신청',
  refundUnavailable: '환불 신청 불가',
  policy: '구매 당시 판매자 환불 기준',
  reason: '신청 사유',
  reasonPlaceholder: '환불을 요청하는 이유를 구체적으로 작성해 주세요.',
  refundHelp:
    '신청 내용을 검토한 후 환불 여부가 결정돼요. 환불이 승인되면 결제한 지갑으로 반환돼요.',
  refundSent: '환불 신청이 접수되었어요. 검토 결과는 이 결제 내역에서 확인할 수 있어요.',
  cancel: '취소',
  submit: '환불 신청하기',
  sending: '신청 중…',
  refresh: '상태 새로고침',
  refreshFailed: '최신 상태를 불러오지 못했어요. 다시 시도해 주세요.',
  failed: '요청을 처리하지 못했어요. 다시 시도해 주세요.',
  eligibilityChanged:
    '환불 신청 가능 상태가 변경되었어요. 최신 결제 상태를 확인해 주세요.',
  more: '더 보기',
  loading: '불러오는 중…',
  empty: '구매·주문 내역이 없어요.',
  browse: '아울렛 둘러보기',
  newest: '최신 결제순',
  count: (n) => `${n}건`,
  status: {
    PAID: '결제 완료',
    PAYMENT_PENDING: '결제 확인 중',
    REFUND_REVIEW: '환불 심사 중',
    REFUND_PENDING: '환불 처리 중',
    REFUNDED: '환불 완료',
    PARTIALLY_REFUNDED: '부분 환불',
    FAILED: '결제 실패',
  },
  refundReason: {
    AVAILABLE: '신청 기한 내에 환불을 요청할 수 있어요.',
    NOT_FUNDED: '결제가 확인되면 환불을 신청할 수 있어요.',
    FUNDS_UNAVAILABLE: '환불 가능한 결제금이 없어요.',
    ALREADY_REFUNDED: '이미 환불된 결제예요.',
    SETTLED: '판매자 정산이 완료되어 신청할 수 없어요.',
    WINDOW_CLOSED: '환불 신청 기한이 지났어요.',
    REVIEW_PENDING: '환불 신청이 접수되어 검토 중이에요.',
    REFUND_PENDING: '환불을 처리하고 있어요. 추가로 신청하지 않아도 돼요.',
    SETTLEMENT_PENDING: '정산이 진행 중이어서 환불을 신청할 수 없어요.',
    STATE_CHECK_REQUIRED: '상태 확인이 끝나면 신청 가능 여부를 안내해요.',
  },
};
const ja: PurchaseCopy = {
  title: '購入・注文履歴',
  intro: '有料区間と有料サービスの支払い履歴を確認できます。',
  details: '支払い詳細',
  section: '有料区間',
  service: '有料サービス',
  unavailableTitle: '表示できない商品',
  seller: '販売者',
  amount: '支払金額',
  number: '支払いID',
  paidAt: '支払い日時',
  requestedAt: '依頼日時',
  network: 'ネットワーク',
  wallet: '支払いウォレット',
  copyWallet: 'ウォレットアドレスをコピー',
  openService: 'サービスを見る',
  openSection: '有料区間を見る',
  requestDetails: '依頼内容',
  requestUnavailable: '元の依頼内容を確認できません。',
  requestEmpty: '入力された依頼項目はありません。',
  emptyValue: '空欄',
  delivery: {
    title: 'ワークスペース',
    waiting: '受付待ち',
    awaitingPayment: '支払いが確認されると制作の依頼が始まります。',
    failed: '制作失敗',
    expired: '期限超過',
    unavailable: '確認不可',
    unavailableDetail: 'この支払いの成果物情報を確認できません。',
    finalizing: '成果物を準備中',
    finalizingDetail: '完成した成果物を閲覧できるよう準備しています。',
    publishedAt: '完成日時',
    viewResult: '成果物を見る',
    openWorkspace: 'ワークスペースへ移動',
  },
  transaction: 'トランザクション',
  copyTransaction: 'トランザクションハッシュをコピー',
  copied: 'コピーしました',
  openExplorer: 'エクスプローラーでトランザクションを表示',
  escrow: '決済金の保管状況',
  held: 'エスクローで保管中',
  settled: '販売者への精算完了',
  checking: '精算状況を確認中',
  refundDeadline: '返金申請期限',
  refundedAmount: '返金額',
  refundedAt: '返金日時',
  refundTransaction: '返金トランザクション',
  refundedReason: '返金理由',
  refundCauses: {
    DELIVERY_DEADLINE_EXCEEDED: '納品期限内に成果物が完成しなかったため',
    SERVICE_DELIVERY_FAILED: '成果物を提供できなかったため',
    REFUND_APPROVED: '返金が承認されました',
  },
  refund: '返金を申請',
  refundUnavailable: '返金申請不可',
  policy: '購入時の販売者の返金基準',
  reason: '申請理由',
  reasonPlaceholder: '返金を希望する理由を具体的に記入してください。',
  refundHelp:
    '申請内容を審査して返金の可否を判断します。承認された場合、支払いに使用したウォレットに返金されます。',
  refundSent: '返金申請を受け付けました。審査結果はこの支払い履歴で確認できます。',
  cancel: 'キャンセル',
  submit: '返金申請を送信',
  sending: '送信中…',
  refresh: '状況を更新',
  refreshFailed: '最新の状況を取得できませんでした。もう一度お試しください。',
  failed: 'リクエストを処理できませんでした。もう一度お試しください。',
  eligibilityChanged:
    '返金申請の可否が変更されました。最新の支払い状況を確認してください。',
  more: 'もっと見る',
  loading: '読み込み中…',
  empty: '購入・注文履歴はありません。',
  browse: 'Outletを見る',
  newest: '支払いが新しい順',
  count: (n) => `${n}件`,
  status: {
    PAID: '支払い完了',
    PAYMENT_PENDING: '支払い確認中',
    REFUND_REVIEW: '返金審査中',
    REFUND_PENDING: '返金処理中',
    REFUNDED: '返金完了',
    PARTIALLY_REFUNDED: '一部返金',
    FAILED: '支払い失敗',
  },
  refundReason: {
    AVAILABLE: '申請期限内に返金を申請できます。',
    NOT_FUNDED: '支払いの確認後に返金を申請できます。',
    FUNDS_UNAVAILABLE: '返金可能な金額がありません。',
    ALREADY_REFUNDED: 'この支払いは返金済みです。',
    SETTLED: '販売者への精算が完了したため申請できません。',
    WINDOW_CLOSED: '返金申請期限を過ぎています。',
    REVIEW_PENDING: '返金申請を受け付け、審査しています。',
    REFUND_PENDING: '返金を処理しています。追加の申請は不要です。',
    SETTLEMENT_PENDING: '精算処理中のため返金を申請できません。',
    STATE_CHECK_REQUIRED: '精算状況の確認後、申請の可否を表示します。',
  },
};
export const purchaseCopy = (language: string): PurchaseCopy =>
  language.startsWith('ko') ? ko : language.startsWith('ja') ? ja : en;
export const purchasePath = (p: Pick<PurchaseDto, 'kind' | 'id'>) =>
  `/outlet/purchases/${p.kind}/${encodeURIComponent(p.id)}`;
export function purchaseAmount(p: Pick<PurchaseDto, 'priceAtomic' | 'tokenDecimals'>) {
  return formatPaywallAmount(formatUnits(BigInt(p.priceAtomic), p.tokenDecimals));
}
export function purchaseNetwork(p: Pick<PurchaseDto, 'network' | 'chainId'>) {
  return (
    (
      { 1: Network.ETHEREUM, 8453: Network.BASE, 91342: Network.GIWA_SEPOLIA } as Record<
        number,
        Network
      >
    )[p.chainId ?? 0] ?? p.network
  );
}
export function purchaseTransactionHref(
  p: Pick<PurchaseDto, 'network' | 'chainId' | 'txHash'>,
) {
  return paywallTransactionHref(purchaseNetwork(p), p.txHash);
}
export const shortenPaymentHash = (value: string) =>
  value.length > 20 ? `${value.slice(0, 10)}…${value.slice(-8)}` : value;
export function purchaseGroups(items: PurchaseDto[], language: string, timeZone: string) {
  const format = new Intl.DateTimeFormat(language, {
    year: 'numeric',
    month: 'long',
    timeZone,
  });
  const groups = new Map<string, PurchaseDto[]>();
  for (const item of items) {
    const month = format.format(new Date(item.paidAt));
    const group = groups.get(month);
    if (group) group.push(item);
    else groups.set(month, [item]);
  }
  return [...groups];
}
export function refundButtonLabel(purchase: PurchaseDto, language: string) {
  const copy = purchaseCopy(language),
    eligibility = purchase.refundEligibility;
  if (eligibility?.allowed) return copy.refund;
  switch (eligibility?.reason) {
    case 'REVIEW_PENDING':
      return copy.status.REFUND_REVIEW;
    case 'REFUND_PENDING':
      return copy.status.REFUND_PENDING;
    case 'ALREADY_REFUNDED':
      return copy.status.REFUNDED;
    case 'STATE_CHECK_REQUIRED':
    case 'SETTLEMENT_PENDING':
      return copy.checking;
    default:
      return copy.refundUnavailable;
  }
}
export function purchasePollInterval(purchase: PurchaseDto) {
  const delivery = purchase.kind === 'services' ? purchase.delivery : undefined;
  if (
    purchase.status === 'PAYMENT_PENDING' ||
    purchase.status === 'REFUND_PENDING' ||
    delivery?.finalizing ||
    (delivery &&
      ['PAYMENT_PENDING', 'REQUESTED', 'ACCEPTED', 'STARTED', 'WORKING'].includes(
        delivery.status,
      )) ||
    ['STATE_CHECK_REQUIRED', 'SETTLEMENT_PENDING'].includes(
      purchase.refundEligibility?.reason ?? '',
    )
  )
    return 5000;
  if (purchase.status === 'REFUND_REVIEW' || purchase.refundEligibility?.allowed)
    return 30000;
  return false;
}

export function canRequestPurchaseRefund(purchase: PurchaseDto, now = Date.now()) {
  const deadline =
    purchase.refundEligibility?.deadline ?? purchase.escrow?.refundRequestUntil;
  return (
    purchase.kind === 'services' &&
    !!purchase.refundEligibility?.allowed &&
    (!deadline || Date.parse(deadline) >= now)
  );
}
