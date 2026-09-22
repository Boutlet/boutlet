import { Command } from 'ioredis';

import { RedisClientOf, RedisDB } from '~/.server/db/redis/redis';
import { EMPTY_EXCHANGE_RATES, type ExchangeRates } from '~/lib/currency/exchange-rates';

import { EXCHANGE_RATE_KEYS, parseExchangeRateSnapshot } from './rate-snapshot';

const CACHE_MS = 30_000;
const FAILURE_RETRY_MS = 5_000;
const STALE_CACHE_MS = 5 * 60_000;
let snapshot: ExchangeRates = EMPTY_EXCHANGE_RATES;
let fetchedAt = 0;
let retryAt = 0;
let pending: Promise<ExchangeRates> | null = null;

async function readRates(): Promise<ExchangeRates> {
  const client = RedisClientOf(RedisDB.DATA);
  if (client.status !== 'ready') {
    const ready = await new Promise<boolean>((resolve) => {
      const onReady = () => finish(true);
      const timer = setTimeout(() => finish(false), 500);
      const finish = (value: boolean) => {
        clearTimeout(timer);
        client.off('ready', onReady);
        resolve(value);
      };
      client.once('ready', onReady);
    });
    if (!ready) throw new Error('Exchange-rate Redis is unavailable');
  }

  // Bound this read without changing shared Redis/BullMQ retry settings.
  const command = new Command('mget', EXCHANGE_RATE_KEYS, { replyEncoding: 'utf8' });
  command.setTimeout(750);
  const values = (await client.sendCommand(command)) as (string | null)[];
  return parseExchangeRateSnapshot(values);
}

/** One batched Redis read per process/30 seconds; failures never reject the root loader. */
export async function getAllExchangeRates(): Promise<ExchangeRates> {
  const now = Date.now();
  const fallback = () =>
    Date.now() - fetchedAt < STALE_CACHE_MS ? snapshot : EMPTY_EXCHANGE_RATES;
  if (now < retryAt) return fallback();
  if (!pending) {
    pending = readRates()
      .then((rates) => {
        snapshot = rates;
        fetchedAt = Date.now();
        retryAt = fetchedAt + CACHE_MS;
        return rates;
      })
      .catch(() => {
        retryAt = Date.now() + FAILURE_RETRY_MS;
        return fallback();
      })
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}
