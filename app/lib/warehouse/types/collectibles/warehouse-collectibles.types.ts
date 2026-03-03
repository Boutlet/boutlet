export interface Collectible {
  collection: Collection;
  type: string;
  network: string;
  contract: Contract;
  itemId: string;
  itemNumber: number;
  name: string;
  description: string;
  categories: string[];
  tags: any[];
  contents: Content[];
  traits: any[];
  nsfw: boolean;
  markets: any[];
  trendingScore: number;
  id: string;
}

interface Collection {
  id: string;
  slug: string;
  name: string;
  avatar: string;
  links: Link[];
}

interface Link {
  name: string;
  link: string;
}

interface Content {
  category: string;
  contentType: string;
  content: string;
  image: string;
  tinyImage: string;
  smallImage: string;
  mediumImage: string;
  largeImage: string;
}

interface Contract {
  network: string;
  address: string;
  extensions: any[];
}
