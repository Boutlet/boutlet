import { uiLanguage, useUiLanguage } from '~/lib/i18n';
import {
  getPaywallInventoryState,
  type PaywallInventory,
} from '~/lib/posts/paywall-inventory';

const ko = {
  section: '유료 구간',
  locked: '구매 후 공개',
  approvalStep: '지갑 승인',
  confirmStep: '결제 확인',
  openStep: '열기',
  title: '이어서 읽어보세요',
  description: '이 구간을 구매하면 내용을 이어서 읽을 수 있어요.',
  purchase: '결제하고 보기',
  login: '로그인하고 구매하기',
  otherOptions: '다른 결제 자산도 선택할 수 있어요.',
  unavailable: '현재 구매 가능한 결제 수단이 없어요.',
  saleDeadline: '판매 마감',
  limitedQuantity: '{count}개 한정',
  inventoryRemaining: '{count}개 남음',
  reservationHeld: '내 수량 1개 확보',
  limitedPurchaseHint:
    '한정 판매 구간은 계정당 1개만 구매할 수 있어요. 남은 수량은 다른 사용자가 결제 중인 수량을 제외한 현재 구매 가능한 수량이에요.',
  inventoryAvailable: '구매 가능 {count}개',
  inventoryReserved: '전량 예약 중',
  inventoryReservedHint:
    '다른 사용자가 남은 수량을 모두 예약했어요. 잠시 후 수량을 다시 확인해 주세요.',
  inventorySoldOut: '품절',
  checkInventory: '수량 다시 확인',
  reservationTime: '선점 남은 시간',
  reservationCancel: '선점 취소',
  reservationExpired: '선점 시간이 지났어요. 남은 수량을 다시 확인해 주세요.',
  reservationCancelled: '선점을 취소했어요.',
  saleEnded: '판매가 종료됐어요',
  saleEndedHint:
    '지금은 새로 구매할 수 없어요. 이미 구매한 콘텐츠는 계속 읽을 수 있어요.',
  publicOpening: '무료로 공개된 구간이에요',
  publicOpeningHint: '공개된 내용을 불러오고 있어요.',
  contentOpened: '콘텐츠를 열었어요',
  back: '뒤로',
  confirm: '유료 구간 결제',
  progress: '결제 진행',
  item: '구매 항목',
  help: '유료 구간 안내',
  close: '닫기',
  asset: '결제 자산',
  total: '최종 결제 금액',
  walletHint:
    '지갑을 연결하고 서명으로 결제를 승인해요. 네트워크 수수료(가스비)는 Boutlet이 부담하므로 별도의 ETH가 필요하지 않아요.',
  networkHint: '선택한 네트워크의 자산으로 결제돼요.',
  pay: '{amount} {symbol} 결제',
  previewPay: '구매 후 화면 보기',
  previewHint: '미리보기에서는 실제 결제가 진행되지 않아요.',
  connecting: '지갑을 연결해 주세요',
  connectingHint: '결제에 사용할 지갑을 선택해 주세요.',
  signing: '지갑에서 결제를 승인해 주세요',
  signingHint: '연결된 지갑에서 자산과 금액을 확인해 주세요.',
  settle: '결제를 확인하고 있어요',
  settleHint: '확인이 끝나면 이 자리에서 내용을 열어드릴게요.',
  loading: '콘텐츠를 불러오고 있어요',
  loadingHint: '접근 권한을 확인하고 내용을 불러와요.',
  failed: '결제를 완료하지 못했어요. 지갑과 결제 자산을 확인해 주세요.',
  serviceUnavailable:
    '결제 서비스에 연결하지 못했어요. 결제는 진행되지 않았으니 잠시 후 다시 시도해 주세요.',
  cancelled: '지갑에서 결제가 취소됐어요. 준비되면 다시 진행해 주세요.',
  paid: '구매 완료',
  reloadTitle: '콘텐츠를 다시 불러와 주세요',
  reloadHint: '구매는 완료됐어요. 다시 결제하지 않고 내용을 불러올 수 있어요.',
  pendingTitle: '구매 상태를 확인해 주세요',
  pendingHint:
    '결제 응답을 확인하지 못했어요. 중복 결제를 방지하기 위해 구매 상태부터 다시 확인해요.',
  retry: '콘텐츠 다시 불러오기',
  check: '구매 상태 다시 확인',
  retryFailed: '아직 내용을 불러오지 못했어요. 잠시 후 다시 확인해 주세요.',
};
type Copy = { [K in keyof typeof ko]: string };
const en: Copy = {
  section: 'Paid section',
  locked: 'Unlock with purchase',
  approvalStep: 'Approval',
  confirmStep: 'Confirmation',
  openStep: 'Read',
  title: 'Continue reading',
  description: 'Purchase this section to continue reading.',
  purchase: 'Purchase and read',
  login: 'Sign in to purchase',
  otherOptions: 'Other payment assets are available.',
  unavailable: 'No payment method is currently available.',
  saleDeadline: 'Sales end',
  limitedQuantity: 'Limited to {count}',
  inventoryRemaining: '{count} remaining',
  reservationHeld: '1 reserved for you',
  limitedPurchaseHint:
    'Limited sections can be purchased once per account. Remaining quantities exclude units reserved by other buyers during checkout.',
  inventoryAvailable: '{count} available',
  inventoryReserved: 'All units currently reserved',
  inventoryReservedHint:
    'Other buyers have reserved all remaining units. Check availability again in a moment.',
  inventorySoldOut: 'Sold out',
  checkInventory: 'Check availability',
  reservationTime: 'Time left to pay',
  reservationCancel: 'Cancel reservation',
  reservationExpired: 'Your reservation expired. Check availability to try again.',
  reservationCancelled: 'Reservation cancelled.',
  saleEnded: 'Sales have ended',
  saleEndedHint: 'New purchases are closed. Existing purchasers can keep reading.',
  publicOpening: 'This section is now free',
  publicOpeningHint: 'Loading the publicly available content.',
  contentOpened: 'Content opened',
  back: 'Back',
  confirm: 'Checkout',
  progress: 'Payment in progress',
  item: 'Your purchase',
  help: 'About this purchase',
  close: 'Close',
  asset: 'Payment asset',
  total: 'Total payment',
  walletHint:
    'Connect your wallet and sign to approve the payment. Boutlet covers the network fee, so you don’t need extra ETH for gas.',
  networkHint: 'Payment uses the asset on the selected network.',
  pay: 'Pay {amount} {symbol}',
  previewPay: 'Preview unlocked content',
  previewHint: 'No payment is made in this preview.',
  connecting: 'Connect your wallet',
  connectingHint: 'Choose the wallet you want to pay with.',
  signing: 'Approve the payment in your wallet',
  signingHint: 'Check the asset and amount in your connected wallet.',
  settle: 'Confirming your payment',
  settleHint: 'The content will open here once confirmed.',
  loading: 'Loading your content',
  loadingHint: 'Checking access and loading this section.',
  failed: 'Payment could not be completed. Check your wallet and payment asset.',
  serviceUnavailable:
    'The payment service is unavailable. No payment was initiated. Please try again shortly.',
  cancelled: 'Payment was cancelled in your wallet. Try again when ready.',
  paid: 'Purchased',
  reloadTitle: 'Load your content again',
  reloadHint: 'Your purchase is complete. Reload the content without paying again.',
  pendingTitle: 'Check your purchase status',
  pendingHint:
    'We could not confirm the payment response. Check your purchase status first to avoid paying twice.',
  retry: 'Reload content',
  check: 'Check purchase status',
  retryFailed: 'The content is not available yet. Please check again shortly.',
};
const ja: Copy = {
  section: '有料セクション',
  locked: '購入後に公開',
  approvalStep: '承認',
  confirmStep: '決済確認',
  openStep: '読む',
  title: '続きを読む',
  description: 'このセクションを購入すると続きを読むことができます。',
  purchase: '購入して読む',
  login: 'ログインして購入',
  otherOptions: '他の決済資産も選択できます。',
  unavailable: '現在利用できる決済方法がありません。',
  saleDeadline: '販売終了',
  limitedQuantity: '{count}点限定',
  inventoryRemaining: '残り{count}点',
  reservationHeld: 'あなたの分を1点確保',
  limitedPurchaseHint:
    '数量限定のセクションは、1アカウントにつき1点まで購入できます。残数は、他の方が決済中の分を除いた、現在購入可能な数量です。',
  inventoryAvailable: '購入可能：{count}点',
  inventoryReserved: '全数予約中',
  inventoryReservedHint:
    '他のユーザーが残りの購入枠をすべて予約しています。少し時間をおいて、残数を確認してください。',
  inventorySoldOut: '売り切れ',
  checkInventory: '残数を確認',
  reservationTime: '予約の残り時間',
  reservationCancel: '予約をキャンセル',
  reservationExpired: '予約の期限が切れました。残数を確認してください。',
  reservationCancelled: '予約をキャンセルしました。',
  saleEnded: '販売は終了しました',
  saleEndedHint: '新規購入はできません。購入済みの方は引き続きお読みいただけます。',
  publicOpening: '無料公開されたセクションです',
  publicOpeningHint: '公開された本文を読み込んでいます。',
  contentOpened: '本文を開きました',
  back: '戻る',
  confirm: 'お支払い',
  progress: '決済手続き中',
  item: '購入内容',
  help: '購入について',
  close: '閉じる',
  asset: '決済資産',
  total: 'お支払い合計',
  walletHint:
    'ウォレットを接続し、署名して支払いを承認します。ネットワーク手数料（ガス代）はBoutletが負担するため、ガス代用のETHを別途用意する必要はありません。',
  networkHint: '選択したネットワークの資産で決済されます。',
  pay: '{amount} {symbol}を支払う',
  previewPay: '購入後の表示を確認',
  previewHint: 'プレビューでは実際の決済は行われません。',
  connecting: 'ウォレットを接続してください',
  connectingHint: '決済に使用するウォレットを選択してください。',
  signing: 'ウォレットで決済を承認してください',
  signingHint: '接続したウォレットで資産と金額を確認してください。',
  settle: '決済を確認しています',
  settleHint: '確認が完了すると、ここに本文が表示されます。',
  loading: 'コンテンツを読み込んでいます',
  loadingHint: 'アクセス権を確認して本文を読み込みます。',
  failed: '決済を完了できませんでした。ウォレットと決済資産を確認してください。',
  serviceUnavailable:
    '決済サービスに接続できませんでした。決済は開始されていません。しばらくしてから再度お試しください。',
  cancelled: 'ウォレットで決済がキャンセルされました。準備ができたら再度お試しください。',
  paid: '購入済み',
  reloadTitle: 'コンテンツを再読み込みしてください',
  reloadHint: '購入は完了しています。再決済せずに本文を読み込めます。',
  pendingTitle: '購入状況を確認してください',
  pendingHint:
    '決済の応答を確認できませんでした。二重決済を防ぐため、まず購入状況を確認します。',
  retry: '本文を再読み込み',
  check: '購入状況を再確認',
  retryFailed: 'まだ本文を読み込めません。しばらくしてから再度確認してください。',
};

export const paywallReaderCopy = (language: string): Copy =>
  ({ ko, en, ja })[uiLanguage(language)];
export const usePaywallReaderCopy = () => paywallReaderCopy(useUiLanguage());

export function paywallInventoryLabel(copy: Copy, inventory: PaywallInventory) {
  const state = getPaywallInventoryState(inventory);
  if (state === 'soldOut') return copy.inventorySoldOut;
  if (state === 'reserved') return copy.inventoryReserved;
  return copy.inventoryAvailable.replace('{count}', String(inventory.available));
}

/** Display decimal strings without rounding payment amounts through Number. */
export function formatPaywallAmount(value: string) {
  const [whole, decimal] = value.split('.');
  const fraction = decimal?.replace(/0+$/, '');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction ? `.${fraction}` : '');
}

export function paywallNetworkLabel(network: string, translate: (key: string) => string) {
  // The generic wallet label is "GIWA" for both chains; a payment must identify
  // the test network explicitly so it cannot be mistaken for mainnet.
  if (network === 'giwa-sepolia') return 'GIWA Sepolia';
  const key = `wallet.network_${network}`;
  const label = translate(key);
  return label === key ? network : label;
}
