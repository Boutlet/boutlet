import { bigQuery } from '~/.server/lib/gcp';

import type { EthereumBlock } from './types/ethereum-block';
import { parseBqJson } from './utils/parse-bq-json';

export const getLastEthereumBlock = async () => {
  const query = `
    SELECT TO_JSON_STRING(t) AS json
    FROM (
      SELECT *
      FROM \`bigquery-public-data.crypto_ethereum.blocks\`
      ORDER BY number DESC
      LIMIT 1
    ) AS t;
  `;
  const [rows] = await bigQuery.query({ query });
  const data = parseBqJson<EthereumBlock>(rows);
  return data[0];
};
