import { uiLanguage, useUiLanguage } from '~/lib/i18n';

const ko = {
  author: '유료 구간 · 내 콘텐츠',
  purchased: '유료 구간 · 구매 완료',
  available: '유료 구간 · 이용 가능',
  public: '공개된 구간',
  sales: '판매 정보',
  receipt: '구매 내역',
  saleCount: '판매량',
  lastSale: '최근 판매',
  purchasedAt: '구매일',
  network: '네트워크',
  transaction: '트랜잭션',
  transactionLink: '트랜잭션 확인',
  copyTransaction: '트랜잭션 해시 복사',
  copied: '복사됨',
  close: '닫기',
  prices: '판매 가격',
  regionInfo: '유료 구간 정보',
};
type PaywallAccessCopy = { [Key in keyof typeof ko]: string };
const en: PaywallAccessCopy = {
  author: 'Paid section · My content',
  purchased: 'Paid section · Purchased',
  available: 'Paid section · Access granted',
  public: 'Public section',
  sales: 'Sales details',
  receipt: 'Purchase details',
  saleCount: 'Purchases',
  lastSale: 'Last purchase',
  purchasedAt: 'Purchased on',
  network: 'Network',
  transaction: 'Transaction',
  transactionLink: 'View transaction',
  copyTransaction: 'Copy transaction hash',
  copied: 'Copied',
  close: 'Close',
  prices: 'Prices',
  regionInfo: 'Paid section details',
};
const ja: PaywallAccessCopy = {
  author: '有料セクション · 自分のコンテンツ',
  purchased: '有料セクション · 購入済み',
  available: '有料セクション · 利用可能',
  public: '公開セクション',
  sales: '販売情報',
  receipt: '購入履歴',
  saleCount: '販売数',
  lastSale: '直近の購入',
  purchasedAt: '購入日時',
  network: 'ネットワーク',
  transaction: '取引',
  transactionLink: '取引を確認',
  copyTransaction: '取引ハッシュをコピー',
  copied: 'コピーしました',
  close: '閉じる',
  prices: '販売価格',
  regionInfo: '有料セクションの情報',
};
export function usePaywallAccessCopy() {
  return { ko, en, ja }[uiLanguage(useUiLanguage())];
}
