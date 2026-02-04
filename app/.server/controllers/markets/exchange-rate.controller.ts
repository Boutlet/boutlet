import { handleServerError, toJson } from '~/.server/lib/utils';
import { getAllExchangeRates } from '~/.server/services/exchanges/tickers.service';

export const ExchangeRateLoader = async () => {
  try {
    const rates = await getAllExchangeRates();
    return toJson(rates);
  } catch (error) {
    return handleServerError(error);
  }
};
