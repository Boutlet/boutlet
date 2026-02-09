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
  agentCache: AgentCache;
  agentWallet: string;
  mintedAtBlock: string;
  mintedAt: string;
  lastSeenBlock: string;
  lastSeenAt: string;
  metaJson: MetaJSON;
  metaHash: string;
  metaUpdatedAt: string;
  metaBlockNumber: string;
  extra: any;
  createdAt: string;
  updatedAt: string;
  stats: Stats;
}

interface AgentCache {
  json?: any;
  kind: string;
  mime?: string;
  bytes?: number;
  isBase64?: boolean;
  url?: string;
  host?: string;
  origin?: string;
  original?: string;
  pathname?: string;
  cid?: string;
  gatewayUrl?: string;
  enc?: string;
}

interface MetaJSON {
  _raw: Raw;
  agentWallet: string;
  source?: string;
  version?: string;
  meshAgentId?: string;
  tags?: string[];
  email?: string;
  chainId?: string;
  twitter?: string;
  website?: string;
  protocols?: string[];
  description?: string;
  agentUrl?: string;
  agentType?: string;
  agent_type?: string;
  categories?: string[];
  capabilities?: string[];
}

interface Raw {
  agentWallet: string;
  source?: string;
  version?: string;
  meshAgentId?: string;
  tags?: string;
  email?: string;
  chainId?: string;
  twitter?: string;
  website?: string;
  protocols?: string;
  description?: string;
  agentUrl?: string;
  agentType?: string;
  agent_type?: string;
  categories?: string;
  capabilities?: string;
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
