// * Unknown
export const UNKNOWN = 'unknown';

// * 타임
export const SEC = 1_000;
export const MIN = 60 * SEC;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
export const WEEK = 7 * DAY;

// * AI 스트림 데이터 타입
export enum AiStreamType {
  START = 'start', // 스트림 시작
  END = 'end', // 스트림 종료
  ERROR = 'error', // 스트림 에러
  THOUGHTS = 'thoughts', // 답변 생각 조각
  CHUNK = 'chunk', // 답변 텍스트 조각
  COMMAND = 'command', // 커맨드 실행
}

// * 기간
export enum Timeframe {
  ONE_DAY = '24h', // 24시간
  SEVEN_DAYS = '7d', // 7일
  THIRTY_DAYS = '30d', // 30일
  ALL = 'all', // 전체 기간
}

// * 이미지 사이즈
export enum ImageSize {
  TINY = 'tiny', // icon: 16x16
  SMALL = 'small', // icon: 32x32
  MEDIUM = 'medium', // icon: 64x64
  LARGE = 'large', // icon: 128x128
  X_LARGE = 'x-large', // icon: 256x256
  X2_LARGE = '2x-large', // icon: 512x512
}

// * 로그 레벨
export enum LogLevel {
  DEBUG = 'debug',
  LOG = 'log',
  INFO = 'info',
  SUCCESS = 'success',
  WARN = 'warning',
  ERROR = 'error',
}

// * 자산 심볼 (일부만 enum으로 관리)
export enum Asset {
  USD = 'USD', // 달러 / Fiat
  KRW = 'KRW', // 원화 / Fiat
  USDT = 'USDT', // 테더
  USDC = 'USDC', // USD 코인
}

// * 자산 타입
export enum CryptoAssetType {
  NATIVE = 'NATIVE', // 네이티브 자산
  TOKEN = 'TOKEN', // 스마트계약 기반 토큰 자산
  STABLE = 'STABLE', // 스테이블코인
}

// * 자산 카테고리
export enum AssetCategory {
  POW = 'pow',
  POS = 'pos',
  LAYER_1 = 'layer-1',
  LAYER_2 = 'layer-2',
  STABLECOIN = 'stablecoin',
  MEME = 'meme',
  DAO = 'dao',
  DEFI = 'defi',
  DEX = 'decentralized-exchange',
  PAYMENT = 'payment',
  MARKETPLACE = 'marketplace',
  GAMING = 'gaming',
  METAVERSE = 'metaverse',
  AI = 'ai',
  IOT = 'iot',
  STORAGE = 'storage',
  ENERGY = 'energy',
  VIDEO = 'video',
  MUSIC = 'music',
  SPORTS = 'sports',
  GAMBLING = 'gambling',
  COLLECTIBLE = 'collectible',
  INSCRIPTION = 'inscription',
}

// * 자산 태그
export enum AssetTag {
  UTXO = 'utxo',
  EVM = 'evm-compatible',
  FIAT_BACKED = 'fiat-backed',
  USD_STABLE = 'usd-stable',
  EUR_STABLE = 'eur-stable',
  US_RESERVE = 'us-strategic-reserve',
  MADE_IN_AMERICA = 'made-in-america',
  MADE_IN_KOREA = 'made-in-korea',
  MINEABLE = 'mineable',
  FARMING = 'farming',
  P2E = 'play-to-earn',
  T2E = 'tap-to-earn',
  ANIMAL = 'animal-meme',
  IP = 'ip-meme',
  POLITICAL = 'political-meme',
  CELEBRITY = 'celebrity-meme',
  WEB3 = 'web3',
  GOVERNANCE = 'governance',
  NFT = 'nft',
  SMART_CONTRACT = 'smart-contract',
  BRC_20 = 'brc-20',
  RUNE = 'rune',
  BITCOIN_FORK = 'bitcoin-forked',
  ETHEREUM_FORK = 'ethereum-forked',
}

export enum SocialType {
  POST = 'post', // 일반 포스트
  NEWS = 'news', // 뉴스 기사
  RESEARCH = 'research', // 리서치 보고서
}

export enum SocialLang {
  EN = 'en',
  KO = 'ko',
  JA = 'ja',
}

export enum SocialCategory {
  STABLECOIN = 'stablecoin',
  AI = 'ai',
  MEME = 'meme',
  EXCHANGE = 'exchange',
  DEFI = 'defi',
  COLLECTIBLES = 'collectibles',
  GAMING = 'gaming',
  CREATIVE = 'creative',
  POLITICAL = 'political',
  TECHNICAL = 'technical',
  FINANCIAL = 'financial',
  ECONOMY = 'economy',
  ANALYSIS = 'analysis',
  ANNOUNCEMENT = 'announcement',
  LISTING = 'listing',
  DELISTING = 'delisting',
  EVENTS = 'events',
  LIFESTYLE = 'lifestyle',
  GOOD_NEWS = 'goodNews',
  BAD_NEWS = 'badNews',
}

export enum SocialStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  ARCHIVED = 'archived',
}

export enum ArticleType {
  FACTUAL = 'factual', // 객관적 사실 전달
  OPINION = 'opinion', // 기자 견해/분석
  EDITORIAL = 'editorial', // 사설/칼럼
  ADVERTORIAL = 'advertorial', // 광고성 기사
}

export enum LengthType {
  SHORT = 'short',
  LONG = 'long',
}

// * 법정 자산 심볼
export enum Fiat {
  USD = Asset.USD,
  KRW = Asset.KRW,
}

// * 스테이블 코인 심볼
export enum Stable {
  USDT = Asset.USDT,
  USDC = Asset.USDC,
}

// * 거래소
export enum Exchange {
  FX_IDC = 'fx-idc', // 환율
  COINBASE = 'coinbase',
  BINANCE = 'binance',
  UPBIT = 'upbit',
  BITHUMB = 'bithumb',
  COINONE = 'coinone',
  KRAKEN = 'kraken',
  OKX = 'okx',
  BITBANK = 'bitbank',
  COINCHECK = 'coincheck',
  UNISWAP = 'uniswap',
  RAYDIUM = 'raydium',
  ORCA = 'orca',
}

// * 거래 타입
export enum ExchangeType {
  SPOT = 'spot', // 현물 거래
  FUTURES = 'futures', // 선물 거래
}

// * 스마트 계약 표준
export enum ContractStandard {
  ERC_20 = 'erc-20', // 표준 토큰
  ERC_721 = 'erc-721', // NFT
  ERC_1155 = 'erc-1155', // NFT
}

// * 커스텀 스마트 계약
export enum ContractCustom {
  CRYPTO_PUNKS = 'cryptopunks', // NFT
  DECENTRALAND = 'decentraland', // NFT
}

// * 스마트 계약 확장
export enum ContractExtension {
  PERMIT = 'permit', // ERC-20 Permit
  DROPS = 'drops', // NFT Drops
}

// * 컬렉티블 타입 (NFT, Ordinals)
export enum CollectibleType {
  EVM_NFT = 'evm-nft',
  ORDINALS = 'ordinals',
}

// * 외부 링크 이름
export enum LinkName {
  WEBSITE = 'website',
  EMAIL = 'email',
  X = 'x', // Twitter
  FACEBOOK = 'facebook',
  INSTAGRAM = 'instagram',
  REDDIT = 'reddit',
  DISCORD = 'discord',
  TELEGRAM = 'telegram',
  GITHUB = 'github',
  TECH_DOC = 'tech-doc',
  TRADING_VIEW = 'trading-view',
  CMC = 'cmc', // CoinMarketCap
  OPENSEA = 'opensea',
  RARIBLE = 'rarible',
  GAMMA = 'gamma',
}

// * 데이터 소스 (출처)
export enum DataSource {
  ORIGINAL = 'original',
  ORDINALS = 'ordinals',
  TRADING_VIEW = 'trading-view',
  CMC = 'cmc', // CoinMarketCap
  OPENSEA = 'opensea',
  RARIBLE = 'rarible',
  GOLD_RUSH = 'gold-rush',
  GAMMA = 'gamma',
}

// * Collectible 마켓플레이스
export enum CollectibleMarketplace {
  OPENSEA = 'opensea',
  RARIBLE = 'rarible',
  GAMMA = 'gamma',
  BLUR = 'blur',
  ELEMENT = 'element',
  MAGIC_EDEN = 'magic-eden',
}

// * Content Type의 카테고리
export enum ContentCategory {
  TEXT = 'text',
  HTML = 'html',
  IMAGE = 'image',
  SVG = 'svg',
  VIDEO = 'video',
  AUDIO = 'audio',
}

// * OrderBy
export enum OrderBy {
  DESC = 'desc', // 내림차순
  ASC = 'asc', // 오름차순
  TRENDING = 'trending', // 트렌딩
  TOP = 'top', // 상위
  POSTS = 'posts', // 포스트 수
  VIEWS = 'views', // 조회수
  MEMBERS = 'members', // 멤버 수
  LATEST_POST = 'latest-post', // 최신 포스트
  LATEST_BOOKMARK = 'latest-bookmark', // 최신 북마크
  FOLLOWERS = 'followers', // 팔로워 수
  LIKES = 'likes', // 좋아요 수
  VOLUME = 'volume', // 거래량순
  MARKET_CAP = 'market-cap', // 시가총액
  PERFORMANCE = 'performance', // 퍼포먼스
  GAINERS = 'gainers', // 상승폭
  LOSERS = 'losers', // 하락폭
  TVL = 'tvl', // TVL
  ADDRESSES_ACTIVE = 'addresses-active', // 활성 주소
  ADDRESSES_NEW = 'addresses-new', // 신규 주소
  TXS_COUNT = 'txs-count', // 트랜잭션 수
  TXS_VOLUME = 'txs-volume', // 트랜잭션 볼륨
  LOWEST_PRICE = 'lowest-price', // 최저가순
  HIGHEST_PRICE = 'highest-price', // 최고가순
  FLOOR_PRICE = 'floor-price', // 바닥가순
  SALES = 'sales', // 판매량순
  PLATFORM_SCORE = 'platform-score', // 플랫폼 점수순
  LIFETIME_AVG_SCORE = 'lifetime-avg-score', // 평점순
  FEEDBACK_COUNT = 'feedback-count', // 피드백 수순
  HIGHEST_SCORE = 'highest-score', // 점수 높은 순
  LOWEST_SCORE = 'lowest-score', // 점수 낮은 순
}

// * Validity Status
export enum ValidityStatus {
  UNKNOWN_ERROR = 'Unknown error',
  VALID = 'Valid',
  BAD_INPUT = 'Bad input',
  CUSTOM_ERROR = 'Custom error',
  PATTERN_MISMATCH = 'Pattern mismatch',
  RANGE_OVERFLOW = 'Range overflow',
  RANGE_UNDERFLOW = 'Range underflow',
  STEP_MISMATCH = 'Step mismatch',
  TOO_LONG = 'Too long',
  TOO_SHORT = 'Too short',
  TOO_SMALL = 'Too small',
  TOO_LARGE = 'Too large',
  TYPE_MISMATCH = 'Type mismatch',
  VALUE_MISSING = 'Value missing',
  ALREADY_TAKEN = 'Already taken',
  START_WITH_LETTER = 'Must start with letter',
  MUST_NOT_CONTAIN_CONSECUTIVE_UNDERSCORES = 'Must not contain consecutive underscores',
  MUST_NOT_CONTAIN_HANGUL_JAMO = 'Must not contain Hangul Jamo characters',
  INVALID_NUMBER = 'Invalid number',
  INVALID_ADDRESS = 'Invalid address',
}
