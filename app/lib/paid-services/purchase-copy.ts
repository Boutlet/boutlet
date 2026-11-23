const en = {
  title: 'Single-use pass',
  unavailable: 'Pass purchases are unavailable for this version.',
  buy: 'Buy one pass',
  confirm: 'Pass checkout',
  receive: 'Receive pass',
  retry: 'Retry payment',
  preparing: 'Preparing your order…',
  ready: 'Your pass is ready.',
  use: 'Use this pass',
  again: 'Buy another pass',
  expired: 'The signature request expired. Start a new order to purchase a pass.',
  canceled: 'Wallet request canceled. You can try again with this order.',
  help: 'Pass checkout information',
  helpDescription:
    'Buy a single-use pass to run this service once. You can use it from this page after payment.',
  terms: 'Escrow and refunds',
  login: 'Log in to purchase',
};
const ko: typeof en = {
  title: '1회 이용권',
  unavailable: '이 버전은 현재 이용권을 구매할 수 없어요.',
  buy: '1회 이용권 구매',
  confirm: '이용권 결제',
  receive: '이용권 받기',
  retry: '결제 다시 시도',
  preparing: '주문을 준비하고 있어요…',
  ready: '결제가 완료되어 이용권이 준비됐어요.',
  use: '구매한 이용권 사용하기',
  again: '이용권 다시 구매',
  expired: '서명 요청이 만료됐어요. 새 주문으로 이용권을 구매해 주세요.',
  canceled: '지갑 요청을 취소했어요. 이 주문으로 다시 시도할 수 있어요.',
  help: '이용권 결제 안내',
  helpDescription:
    '1회 이용권을 구매하면 이 서비스를 한 번 실행할 수 있어요. 결제가 완료되면 이 페이지에서 이용권을 사용할 수 있어요.',
  terms: '에스크로·환불 안내',
  login: '로그인하고 구매',
};
const ja: typeof en = {
  title: '1回利用券',
  unavailable: 'このバージョンの利用券は現在購入できません。',
  buy: '1回利用券を購入',
  confirm: '利用券のお支払い',
  receive: '利用券を受け取る',
  retry: '支払いを再試行',
  preparing: '注文を準備しています…',
  ready: '支払いが完了し、利用券を使用できます。',
  use: '購入した利用券を使う',
  again: '利用券を再購入',
  expired: '署名リクエストの期限が切れました。新しい注文で利用券を購入してください。',
  canceled: 'ウォレットのリクエストをキャンセルしました。この注文で再試行できます。',
  help: '利用券のお支払いについて',
  helpDescription:
    '1回利用券を購入すると、このサービスを一度実行できます。支払い後はこのページから利用券を使えます。',
  terms: 'エスクローと返金について',
  login: 'ログインして購入',
};
export function purchaseCopy(language: string) {
  return language.startsWith('ko') ? ko : language.startsWith('ja') ? ja : en;
}
