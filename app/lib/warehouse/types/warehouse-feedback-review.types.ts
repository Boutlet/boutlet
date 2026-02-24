export interface Erc8004FeedbackReview {
  summaryText: string;
  sentiment: number;
  pros: string[];
  cons: string[];
  highlights: string[];
  topics: Topic[];
  reviewCount: number;
  uniqueRaters: number;
}

interface Topic {
  topic: string;
  keywords: string[];
  sentiment: number;
  count: number;
  scoreAvg: number;
}
