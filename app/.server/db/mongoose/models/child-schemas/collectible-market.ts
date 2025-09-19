import { Schema } from 'mongoose';

import { DataSource } from '~/common/constants';

export interface CollectibleMarket {
  dataSource: DataSource;
  bestListQuote?: string;
  bestListPrice?: number;
  bestListPriceUsd?: number;
  bestOfferQuote?: string;
  bestOfferPrice?: number;
  bestOfferPriceUsd?: number;
  lastSaleQuote?: string;
  lastSalePrice?: number;
  lastSalePriceUsd?: number;
  lastSaleAt?: Date;
  updatedAt: Date;
}

const collectibleMarketSchema = new Schema<CollectibleMarket>(
  {
    dataSource: {
      type: String,
      enum: Object.values(DataSource),
      required: true,
    },
    bestListQuote: { type: String },
    bestListPrice: { type: Number },
    bestListPriceUsd: { type: Number },
    bestOfferQuote: { type: String },
    bestOfferPrice: { type: Number },
    bestOfferPriceUsd: { type: Number },
    lastSaleQuote: { type: String },
    lastSalePrice: { type: Number },
    lastSalePriceUsd: { type: Number },
    lastSaleAt: { type: Date },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

export default collectibleMarketSchema;
