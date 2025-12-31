import { toJson } from '~/.server/lib/utils';
import { getAllExchangeRates } from '~/.server/services/exchanges/tickers.service';

export const ExchangeRateLoader = async () => {
  const rates = await getAllExchangeRates();
  return toJson(rates);
};
