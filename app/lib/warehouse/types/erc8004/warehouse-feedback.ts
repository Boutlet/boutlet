export interface Erc8004Feedback {
  erc8004Id: string;
  network: string;
  caip: string;
  chainId: number;
  reputationRegistry: string;
  agentTokenId: string;
  clientAddress: string;
  feedbackIndex: string;
  value: string;
  valueDecimals: number;
  normalizedScore: number;
  blockNumber: string;
  txHash: string;
  id: string;
  ratingValue: number;
  tag1: Tag;
  tag2: Tag;
  endpoint: string;
  feedbackUri: string;
  comment: string;
  blockTime: string;
}

interface Tag {
  key: string;
  labelEn: string;
  labelKo: string;
  labelJa: string;
}
