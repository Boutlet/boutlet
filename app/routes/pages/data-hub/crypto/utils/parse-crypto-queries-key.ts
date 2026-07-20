import { OrderBy } from '~/common/constants';
import type { CryptoListQueriesKey } from '~/stores/use-crypto-list-store';

/** loader redirect 기본값(orderBy=volume)과 URL·state 키를 맞춤 */
export function normalizeCryptoListQueriesKey(
  key: CryptoListQueriesKey,
): CryptoListQueriesKey {
  return {
    orderBy: key.orderBy ?? OrderBy.VOLUME,
    keyword: key.keyword,
    group: key.group,
    networks: key.networks,
  };
}
