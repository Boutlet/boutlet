export interface Erc8004Agent {
  id: string;
  network: string;
  caip: string;
  chainId: number;
  identityRegistry: string;
  reputationRegistry: string;
  agentTokenId: string;
  owner: string;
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
  metaUpdatedAt: string;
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
