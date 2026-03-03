export interface Collection {
  id: string;
  slug: string;
  types: string[];
  networks: string[];
  contracts: Contract[];
  name: string;
  description: string;
  totalSupply: number;
  categories: string[];
  tags: any[];
  visibility: boolean;
  avatar: string;
  banner?: string;
  creators: any[];
  links: Link[];
  trendingScore: number;
  likeCount: number;
  stats: any[];
}

interface Contract {
  network: string;
  address: string;
  extensions: any[];
}

interface Link {
  name: string;
  link: string;
}

export interface CollectionActivity {
  id: string;
  collection: string;
  network: string;
  contract: Contract;
  itemId: string;
  type: string;
  tx: string;
  sender: string;
  receiver: string;
  amount: number;
  quote: string;
  price: number;
  fee: number;
  time: string;
  exchange?: string;
}
