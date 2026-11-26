import type { ServiceDto } from './types';

export interface SellerServiceVersion {
  i18n?: ServiceDto['i18n'];
  introduction?: ServiceDto['introduction'];
  plans?: ServiceDto['plans'];
  inputSchema?: ServiceDto['inputSchema'];
  id: string;
  version: number;
  reviewStatus: string;
  sellerAddress: string;
  providerBinding: Record<string, unknown>;
  executionPolicy?: { deliveryProtocol?: string; deliveryDeadlineSeconds?: number };
  settlementPolicy?: Pick<ServiceDto, 'visibility' | 'embedPolicy'> & {
    trialPolicy?: ServiceDto['trial'];
  };
}
export interface SellerServiceDetail {
  service: ServiceDto;
  currentService?: ServiceDto | null;
  versions: SellerServiceVersion[];
}

const en = {
  register: 'Register a service',
  intro: 'Manage your services and track their review status.',
  services: 'My services',
  prepare: 'Before you register',
  wallet: 'Verified payout wallet',
  copyWallet: 'Copy payout wallet address',
  walletHint:
    'Prepare a verified personal wallet to receive your share of each sale. The payout wallet you select is fixed when the service is approved.',
  api: 'Buyer form and seller API',
  apiHint:
    'Define the buyer input fields in JSON Schema. Prepare an HTTPS API with a POST endpoint to start a run and a GET endpoint to retrieve its status and result.',
  first: 'Register your first service',
  firstHint:
    'Add the service details and price, then connect your API to request a review.',
  noMatches: 'No services with this status.',
  all: 'All',
  more: 'Next page',
  firstPage: 'First page',
  statuses: {
    DRAFT: 'Draft',
    IN_REVIEW: 'In review',
    APPROVED: 'Approved',
    REJECTED: 'Changes requested',
    PAUSED: 'Paused',
    RETIRED: 'Retired',
  },
  thumbnail: 'Service thumbnail',
  buyerInputInfo: 'Buyer input details',
  fieldRequired: 'Required',
  fieldOptional: 'Optional',
  trialEnabled: 'Enabled',
  review: 'Version history',
  price: 'Price per run',
  slug: 'Service identifier',
  edit: 'Edit draft',
  submitted: 'Review requested.',
  reviewHint: 'The team will review the service details and API integration.',
  registrationIntro:
    'Set up your service and connect the API that processes buyer requests.',
};
const ja: typeof en = {
  register: 'サービスを登録',
  intro: '出品したサービスと審査状況を確認できます。',
  services: '出品サービス',
  prepare: '登録前の準備',
  wallet: '売上を受け取るウォレット',
  copyWallet: '売上受取用ウォレットのアドレスをコピー',
  walletHint:
    '売上を受け取るため、本人確認済みの個人ウォレットを用意してください。選択した受取ウォレットはサービスの承認時に確定します。',
  api: '入力フォームと出品者 API',
  apiHint:
    '購入者の入力項目を JSON Schema で定義します。実行を開始する POST と、状態・結果を取得する GET のエンドポイントを持つ HTTPS API を用意してください。',
  first: '最初のサービスを登録しましょう',
  firstHint: 'サービスの紹介と価格を入力し、API を接続すると審査を申請できます。',
  noMatches: 'この状態のサービスはありません。',
  all: 'すべて',
  more: '次のページ',
  firstPage: '最初のページ',
  statuses: {
    DRAFT: '下書き',
    IN_REVIEW: '審査中',
    APPROVED: '承認済み',
    REJECTED: '要修正',
    PAUSED: '一時停止',
    RETIRED: '提供終了',
  },
  thumbnail: 'サービスのサムネイル',
  buyerInputInfo: '購入者の入力情報',
  fieldRequired: '必須',
  fieldOptional: '任意',
  trialEnabled: '有効',
  review: 'バージョンと審査',
  price: '1回の利用料金',
  slug: 'サービス識別子',
  edit: '下書きを編集',
  submitted: '審査を申請しました。',
  reviewHint: '運営チームがサービスの内容と API 連携を確認します。',
  registrationIntro:
    '販売するサービスを設定し、購入者の入力を処理する API を接続します。',
};
const ko: typeof en = {
  register: '내 서비스 등록',
  intro: '등록한 서비스와 검토 상태를 확인하세요.',
  services: '내 서비스',
  prepare: '등록 전 준비사항',
  wallet: '정산 받을 지갑',
  copyWallet: '정산 지갑 주소 복사',
  walletHint:
    '판매 대금을 받을 본인 인증된 개인 지갑을 준비하세요. 서비스가 승인되면 선택한 정산 지갑이 고정돼요.',
  api: '입력 양식과 판매자 API',
  apiHint:
    '구매자에게 받을 입력 항목을 JSON Schema로 정의하세요. 실행을 시작하는 POST 경로와 상태·결과를 조회하는 GET 경로가 있는 HTTPS API를 준비하세요.',
  first: '첫 서비스를 등록해 보세요',
  firstHint: '서비스 소개와 가격을 작성하고 API를 연결하면 검토를 요청할 수 있어요.',
  noMatches: '이 상태의 서비스가 아직 없어요.',
  all: '전체',
  more: '다음 페이지',
  firstPage: '첫 페이지',
  statuses: {
    DRAFT: '초안',
    IN_REVIEW: '검토 중',
    APPROVED: '승인됨',
    REJECTED: '수정 요청',
    PAUSED: '판매 중지',
    RETIRED: '판매 종료',
  },
  thumbnail: '서비스 썸네일',
  buyerInputInfo: '구매자 입력 정보',
  fieldRequired: '필수',
  fieldOptional: '선택',
  trialEnabled: '사용 중',
  review: '버전과 검토',
  price: '1회 이용 가격',
  slug: '서비스 식별자',
  edit: '초안 수정',
  submitted: '검토를 요청했어요.',
  reviewHint: '운영팀이 서비스 정보와 API 연동을 검토하고 있어요.',
  registrationIntro: '판매할 서비스를 구성하고 구매자의 입력을 처리할 API를 연결하세요.',
};
export const sellerWorkspaceCopy = (language: string) =>
  language === 'ko' ? ko : language === 'ja' ? ja : en;
