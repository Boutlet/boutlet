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
  createdAt: string;
  updatedAt: string;
  stats: Stats;
  reviewSummaries: ReviewSummary[];
}

interface Registration {
  agentId: number;
  agentRegistry: string;
  chainId?: number;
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
  endpoint: string;
  tools?: string[];
  prompts?: string[];
  version?: string;
  capabilities?: string[];
  skills?: string[];
  domains?: Array<number | string>;
  a2aSkills?: string[];
  type?: string;
  mcpTools?: string[];
  mcpPrompts?: string[];
  description?: string;
  repository?: string;
  handle?: string;
  platform?: string;
  chain?: string;
  docker?: string;
  endpoints?: string[];
  status?: string;
  healthCheck?: string;
  toolsEndpoint?: string;
}

interface Stats {
  feedbackCount: number;
  uniqueRaters: number;
  lifetimeAvgScore: number;
  last30dAvgScore: number;
  last7dAvgScore: number;
  confidence: number;
  updatedAt: string;
}
