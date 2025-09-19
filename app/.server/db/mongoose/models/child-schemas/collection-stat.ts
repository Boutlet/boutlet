import { Schema } from 'mongoose';

import { DataSource } from '~/common/constants';

export interface CollectionStat {
  dataSource: DataSource;
  quote: string;
  floorPrice?: number;
  floorPriceUsd?: number;
  floorPrice24hChange?: number;
  floorPrice24hChangePercent?: number;
  floorPrice7dChange?: number;
  floorPrice7dChangePercent?: number;
  floorPrice30dChange?: number;
  floorPrice30dChangePercent?: number;
  volume24h?: number;
  volume24hUsd?: number;
  volume24hChange?: number;
  volume24hChangePercent?: number;
  volume7d?: number;
  volume7dUsd?: number;
  volume7dChange?: number;
  volume7dChangePercent?: number;
  volume30d: number;
  volume30dUsd?: number;
  volume30dChange: number;
  volume30dChangePercent: number;
  volumeAllTime?: number;
  volumeAllTimeUsd?: number;
  sales24h?: number;
  sales24hChange?: number;
  sales24hChangePercent?: number;
  sales7d?: number;
  sales7dChange?: number;
  sales7dChangePercent?: number;
  sales30d?: number;
  sales30dChange?: number;
  sales30dChangePercent?: number;
  salesAllTime?: number;
  averagePrice24h?: number;
  averagePrice24hUsd?: number;
  averagePrice24hChange?: number;
  averagePrice24hChangePercent?: number;
  averagePrice7d?: number;
  averagePrice7dUsd?: number;
  averagePrice7dChange?: number;
  averagePrice7dChangePercent?: number;
  averagePrice30d?: number;
  averagePrice30dUsd?: number;
  averagePrice30dChange?: number;
  averagePrice30dChangePercent?: number;
  averagePriceAllTime?: number;
  averagePriceAllTimeUsd?: number;
  marketCap?: number;
  marketCapUsd?: number;
  owners?: number;
  assets?: number;
  updatedAt: Date;
}

const collectionStatSchema = new Schema<CollectionStat>(
  {
    dataSource: { type: String, enum: Object.values(DataSource), required: true },
    quote: { type: String, required: true },
    floorPrice: { type: Number },
    floorPriceUsd: { type: Number },
    floorPrice24hChange: { type: Number },
    floorPrice24hChangePercent: { type: Number },
    floorPrice7dChange: { type: Number },
    floorPrice7dChangePercent: { type: Number },
    floorPrice30dChange: { type: Number },
    floorPrice30dChangePercent: { type: Number },
    volume24h: { type: Number },
    volume24hUsd: { type: Number },
    volume24hChange: { type: Number },
    volume24hChangePercent: { type: Number },
    volume7d: { type: Number },
    volume7dUsd: { type: Number },
    volume7dChange: { type: Number },
    volume7dChangePercent: { type: Number },
    volume30d: { type: Number, required: true },
    volume30dUsd: { type: Number },
    volume30dChange: { type: Number, required: true },
    volume30dChangePercent: { type: Number, required: true },
    volumeAllTime: { type: Number },
    volumeAllTimeUsd: { type: Number },
    sales24h: { type: Number },
    sales24hChange: { type: Number },
    sales24hChangePercent: { type: Number },
    sales7d: { type: Number },
    sales7dChange: { type: Number },
    sales7dChangePercent: { type: Number },
    sales30d: { type: Number },
    sales30dChange: { type: Number },
    sales30dChangePercent: { type: Number },
    salesAllTime: { type: Number },
    averagePrice24h: { type: Number },
    averagePrice24hUsd: { type: Number },
    averagePrice24hChange: { type: Number },
    averagePrice24hChangePercent: { type: Number },
    averagePrice7d: { type: Number },
    averagePrice7dUsd: { type: Number },
    averagePrice7dChange: { type: Number },
    averagePrice7dChangePercent: { type: Number },
    averagePrice30d: { type: Number },
    averagePrice30dUsd: { type: Number },
    averagePrice30dChange: { type: Number },
    averagePrice30dChangePercent: { type: Number },
    averagePriceAllTime: { type: Number },
    averagePriceAllTimeUsd: { type: Number },
    marketCap: { type: Number },
    marketCapUsd: { type: Number },
    owners: { type: Number },
    assets: { type: Number },
    updatedAt: { type: Date, required: true },
  },
  { _id: false },
);

export default collectionStatSchema;
