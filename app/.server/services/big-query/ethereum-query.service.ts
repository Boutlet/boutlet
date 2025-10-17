import { bigQuery } from '~/.server/lib/gcp';

import type { EthereumBlock } from './types/ethereum-block';
import { decodeBlockCursor, encodeBlockCursor } from './utils/cursor-pagination';
import { parseBqJson } from './utils/parse-bq-json';

// * 최근 이더리움 블록 조회
export const getBqEthereumLastBlock = async () => {
  const query = `
    SELECT TO_JSON_STRING(t) AS json
    FROM (
      SELECT *
      FROM \`bigquery-public-data.crypto_ethereum.blocks\`
      ORDER BY number DESC
      LIMIT 1
    ) AS t;
  `;
  const [rows] = await bigQuery.query({ query, location: 'US' });
  const data = parseBqJson<EthereumBlock>(rows);
  return data[0];
};

// * 최근 이더리움 블록들 조회
interface FindBqEthereumLastBlocksArgs {
  limit?: number;
  cursor?: string | null;
}

export const findBqEthereumLastBlocks = async ({
  limit = 20,
  cursor = null,
}: FindBqEthereumLastBlocksArgs = {}): Promise<{
  items: EthereumBlock[];
  cursor: string | null;
}> => {
  let beforeNumber: number | null = null;
  let beforeHash: string | null = null;

  if (cursor) {
    const c = decodeBlockCursor(cursor);
    beforeNumber = Number(c.beforeNumber);
    beforeHash = c.beforeHash;
  }

  const query = `
    SELECT TO_JSON_STRING(t) AS json
    FROM (
      SELECT *
      FROM \`bigquery-public-data.crypto_ethereum.blocks\`
      WHERE (
        @beforeNumber IS NULL
        OR number < @beforeNumber
        OR (number = @beforeNumber AND \`hash\` < @beforeHash)
      )
      ORDER BY number DESC, \`hash\` DESC
      LIMIT @limit
    ) AS t
  `;

  const params = {
    beforeNumber,
    beforeHash,
    limit: Number(limit),
  };
  const types = {
    beforeNumber: 'INT64',
    beforeHash: 'STRING',
    limit: 'INT64',
  } as const;

  const [rows] = await bigQuery.query({
    query,
    params,
    types,
    location: 'US',
  });

  const items = parseBqJson<EthereumBlock>(rows);

  let nextCursor: string | null = null;
  if (items.length === limit) {
    const last = items[items.length - 1];
    nextCursor = encodeBlockCursor({
      beforeNumber: last.number,
      beforeHash: last.hash,
    });
  }

  return { items, cursor: nextCursor };
};

// * 이더리움 블록 해시로 조회
interface FindBqEthereumBlockByHashArgs {
  blockHash: string;
}

export const findBqEthereumBlockByHash = async ({
  blockHash,
}: FindBqEthereumBlockByHashArgs): Promise<EthereumBlock | null> => {
  const query = `
    SELECT TO_JSON_STRING(t) AS json
    FROM (
      SELECT *
      FROM \`bigquery-public-data.crypto_ethereum.blocks\`
      WHERE \`hash\` = @blockHash
      LIMIT 1
    ) AS t
  `;

  const params = { blockHash };
  const types = { blockHash: 'STRING' } as const;

  const [rows] = await bigQuery.query({
    query,
    params,
    types,
    location: 'US',
  });

  if (!rows?.length) return null;
  const [block] = parseBqJson<EthereumBlock>(rows);
  return block ?? null;
};

// * 이더리움 블록 번호로 조회
interface FindBqEthereumBlockByNumberArgs {
  blockNumber: number;
}

export const findBqEthereumBlockByNumber = async ({
  blockNumber,
}: FindBqEthereumBlockByNumberArgs): Promise<EthereumBlock | null> => {
  const query = `
    SELECT TO_JSON_STRING(t) AS json
    FROM (
      SELECT *
      FROM \`bigquery-public-data.crypto_ethereum.blocks\`
      WHERE number = @blockNumber
      LIMIT 1
    ) AS t
  `;

  const params = { blockNumber: Number(blockNumber) };
  const types = { blockNumber: 'INT64' } as const;

  const [rows] = await bigQuery.query({
    query,
    params,
    types,
    location: 'US',
  });

  if (!rows?.length) return null;
  const [block] = parseBqJson<EthereumBlock>(rows);
  return block ?? null;
};
