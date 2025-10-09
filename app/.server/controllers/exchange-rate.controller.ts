import { toJson } from '../lib/utils';
import { getAllExchangeRates } from '../services/exchanges/tickers.service';

export const ExchangeRateLoader = async () => {
  const rates = await getAllExchangeRates();
  return toJson(rates);
};
