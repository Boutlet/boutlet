import type { Document } from 'mongoose';
import { Schema } from 'mongoose';

import { Exchange, ExchangeType } from '~/common/constants';

import { generateModel, MongoDB } from '../mongoose';

export interface Ticker extends Document<Schema.Types.ObjectId> {
  _id: Schema.Types.ObjectId;
  market: string;
  exchange: Exchange;
  type: ExchangeType;
  pair: string; // e.g. 'BTC-USD'
  base: string; // e.g. 'BTC'
  quote: string; // e.g. 'USD'
  lastPrice: number;
  lastPriceChange: number;
  lastPriceChangePercent: number;
  volume24h: number;
  volume30d?: number;
  volumeQuote24h?: number;
  volumeQuote30d?: number;
  time?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const tickerSchema = new Schema<Ticker>({
  _id: { type: Schema.Types.ObjectId, auto: true },
  market: { type: String, required: true, unique: true },
  exchange: { type: String, enum: Object.values(Exchange), required: true },
  type: { type: String, enum: Object.values(ExchangeType), required: true },
  pair: { type: String, required: true },
  base: { type: String, required: true },
  quote: { type: String, required: true },
  lastPrice: { type: Number, required: true },
  lastPriceChange: { type: Number },
  lastPriceChangePercent: { type: Number },
  volume24h: { type: Number },
  volume30d: { type: Number },
  volumeQuote24h: { type: Number },
  volumeQuote30d: { type: Number },
  time: { type: Date },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

tickerSchema.index({ exchange: 1, quote: 1 });
tickerSchema.index({ base: 1, quote: 1 });

const models = generateModel<Ticker>([MongoDB.Warehouse], 'Ticker', tickerSchema);
const TickerModel = models.getModel;

export default TickerModel;
