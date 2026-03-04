export interface Erc8004Agent {
  id: string;
  network: string;
  caip: string;
  chainId: number;
  identityRegistry: string;
  reputationRegistry: string;
  agentTokenId: string;
  owner: string;
  categories: Erc8004Category[];
  agentUri: string;
  agentWallet: string;
  name: string;
  description: string;
  image: string;
  services: Service[];
  serviceNames: string[];
  x402Support: boolean;
  active: boolean;
  registrations: Registration[];
  supportedTrust: string[];
  supportedTrustKeys: string[];
  lastCachedAt: string;
  mintedAtBlock: string;
  mintedAt: string;
  // metaUpdatedAt: string;
  stats: Stats;
  reviewSummaries: ReviewSummary[];
}

export interface Erc8004AgentMetadata {
  id: string;
  network: string;
  caip: string;
  chainId: number;
  identityRegistry: string;
  reputationRegistry: string;
  agentTokenId: string;
  owner: string;
  agentUri: string;
  agentCache: AgentCache;
  agentWallet: string;
  type: string;
  name: string;
  description: string;
  image: string;
  services: Service[];
  serviceNames: string[];
  x402Support: boolean;
  active: boolean;
  registrations: Registration[];
  supportedTrust: string[];
  supportedTrustKeys: string[];
  cachedFromUri: string;
  lastCachedAt: string;
  mintedAtBlock: string;
  mintedAt: string;
  metaJson: MetaJSON;
  metaHash: string;
  metaUpdatedAt: string;
  metaBlockNumber: string;
}

interface Registration {
  agentId: number | null;
  agentRegistry: string;
}

interface ReviewSummary {
  lang: string;
  reviewCount: number;
  uniqueRaters: number;
  summaryText: string;
  sentiment: number;
  pros: string[];
  cons: string[];
  highlights: string[];
  topics: Topic[];
}

interface Topic {
  count: number;
  topic: string;
  keywords: string[];
  scoreAvg: number;
  sentiment: number;
}

interface Service {
  name?: string;
  version?: string;
  endpoint: string;
  mcpTools?: string[];
  mcpPrompts?: string[];
  a2aSkills?: string[];
  skills?: Array<number | string>;
  domains?: Array<number | string>;
  tools?: string[];
  prompts?: string[];
  capabilities?: string[];
  description?: string;
  a2a?: boolean;
  price?: string;
  method?: string;
  inputSchema?: InputSchema;
  outputSchema?: OutputSchema;
  type?: string;
  repository?: string;
  handle?: string;
  platform?: string;
  chain?: string;
  docker?: string;
  endpoints?: string[];
  address?: string;
  account?: string;
}

interface InputSchema {
  type: string;
  properties: InputSchemaProperties;
}

interface InputSchemaProperties {
  message?: PurpleButton;
  button?: PurpleButton;
}

interface PurpleButton {
  type: string;
  description: string;
}

interface OutputSchema {
  type: string;
  properties: OutputSchemaProperties;
}

interface OutputSchemaProperties {
  data?: Data;
  count?: CountClass;
  source?: CountClass;
  timestamp?: CountClass;
  defi_trending?: CountClass;
  crypto_trending?: CountClass;
  message?: CountClass;
  button?: CountClass;
}

interface CountClass {
  type: string;
}

interface Data {
  type: string;
  items?: Items;
}

interface Items {
  type: string;
  properties: ItemsProperties;
}

interface ItemsProperties {
  id: CountClass;
  name: CountClass;
  rank: CountClass;
  price: CountClass;
  symbol: CountClass;
  market_cap: CountClass;
  volume_24h: CountClass;
  percent_change_24h: CountClass;
}

interface Stats {
  feedbackCount: number;
  uniqueRaters: number;
  lifetimeAvgScore: number;
  last30dAvgScore: number;
  last7dAvgScore: number;
  confidence: number;
  platformScore: number;
  lastFeedbackAt: string;
  platformScoreBreakdown: PlatformScoreBreakdown;
  updatedAt: string;
}

interface PlatformScoreBreakdown {
  caps: any[];
  inputs: Inputs;
  version: number;
  components: Components;
  platformScore: number;
}

interface Components {
  qualityScore: number;
  freshnessScore: number;
  confidenceScore: number;
  volumeDiversityScore: number;
  featuresMetadataScore: number;
}

interface Inputs {
  hasDesc: boolean;
  hasName: boolean;
  imageOk: boolean | null;
  hasImage: boolean;
  confidence: number;
  x402Support: boolean | null;
  uniqueRaters: number;
  feedbackCount: number;
  freshnessDays: number;
  lastFeedbackAt: string;
  serviceMatched: string[];
  lifetimeAvgScore: number;
}

interface AgentCache {
  cid: string;
  kind: string;
  original: string;
  gatewayUrl: string;
}

interface MetaJSON {
  _raw: Raw;
  agentWallet: string;
}

interface Raw {
  agentWallet: string;
}

export enum Erc8004Category {
  FINANCE = 'FINANCE', // 금융 (크립토/주식/부동산/디파이)
  COMMERCE = 'COMMERCE', // 상거래 (쇼핑/마켓플레이스/광고)
  MONETIZATION = 'MONETIZATION', // 수익화
  CONTENT_CREATION = 'CONTENT_CREATION', // 콘텐츠 제작 (글쓰기/코딩/음악/아트)
  SECURITY = 'SECURITY', // 보안
  AGENT_INFRA = 'AGENT_INFRA', // 에이전트 인프라 (오케스트레이션/평가/라우팅/모니터링)
  KNOWLEDGE = 'KNOWLEDGE', // 지식 (검색/요약/질문응답)
  ROBOTICS = 'ROBOTICS', // 로보틱스 (드론/자율주행/제조)
  LOGISTICS = 'LOGISTICS', // 물류 (배송/재고관리/공급망)
  EDUCATION = 'EDUCATION', // 교육 (언어학습/코딩교육/개인튜터)
  ANALYTICS = 'ANALYTICS', // 분석 (데이터분석/인사이트/예측)
  TRUST_SAFETY = 'TRUST_SAFETY', // 신뢰 (팩트체크/사기탐지/컴플라이언스)
  RESEARCH = 'RESEARCH', // 연구 (논문작성/실험/시뮬레이션)
  DEVELOPMENT = 'DEVELOPMENT', // 개발 (프레임워크/도구/라이브러리)
  PRODUCT_MANAGEMENT = 'PRODUCT_MANAGEMENT', // 제품 관리 (로드맵/피드백/협업)
  CUSTOMER_SUPPORT = 'CUSTOMER_SUPPORT', // 고객 지원 (챗봇/티켓관리/FAQ)
  PLANNING = 'PLANNING', // 기획 (일정관리/프로젝트관리/아이디어발굴)
  STRATEGY = 'STRATEGY', // 전략 (비즈니스전략/마케팅전략/게임전략)
  PRODUCTIVITY = 'PRODUCTIVITY', // 생산성 (시간관리/집중력/업무자동화)
  SCIENCE = 'SCIENCE', // 과학 (물리/화학/생물/천문)
  LEGAL = 'LEGAL', // 법률 (계약서작성/법률상담/규제준수)
  DIVINATION = 'DIVINATION', // 점술 (운세/타로/사주)
  HEALTHCARE = 'HEALTHCARE', // 헬스케어 (진단/치료/피트니스)
  ART = 'ART', // 예술 (그림/음악/문학/영화)
  GAMING = 'GAMING', // 게임
  SOCIAL = 'SOCIAL', // 소셜 (커뮤니티/소셜네트워크/데이트)
  SPORTS = 'SPORTS', // 스포츠 (경기분석/선수관리/팬참여)
  TEST = 'TEST', // 테스트 (테스트)
}

export enum Erc8004Group {
  FINANCE = 'FINANCE', // 금융 (FINANCE)
  COMMERCE = 'COMMERCE', // 비즈니스 (COMMERCE/MONETIZATION/LOGISTICS)
  CREATIVE = 'CREATIVE', // 창작 (CONTENT_CREATION/ART/GAMING/SOCIAL/SPORTS)
  DEVELOPMENT = 'DEVELOPMENT', // 개발 (SECURITY/DEVELOPMENT/ROBOTICS)
  AUTOMATION = 'AUTOMATION', // 관리/자동화 (AGENT_INFRA/PRODUCT_MANAGEMENT/PLANNING/PRODUCTIVITY)
  KNOWLEDGE = 'KNOWLEDGE', // 지식인 (KNOWLEDGE/SCIENCE/EDUCATION)
  EXPERT = 'EXPERT', // 전문가 (ANALYTICS/TRUST_SAFETY/RESEARCH/STRATEGY/LEGAL/HEALTHCARE)
}
