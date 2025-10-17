import { bigQuery } from '~/.server/lib/gcp';

import type { BitcoinBlock } from './types/bitcoin-block';
import type { BitcoinTx } from './types/bitcoin-tx';
import {
  decodeBlockCursor,
  decodeTxCursor,
  encodeBlockCursor,
  encodeTxCursor,
} from './utils/cursor-pagination';
import { parseBqJson } from './utils/parse-bq-json';

// * 최근 비트코인 블록 조회
export const findBqBitcoinLastBlock = async () => {
  const query = `
    SELECT TO_JSON_STRING(t) AS json
    FROM (
      SELECT *
      FROM \`bigquery-public-data.crypto_bitcoin.blocks\`
      ORDER BY number DESC
      LIMIT 1
    ) AS t;
  `;
  const [rows] = await bigQuery.query({ query, location: 'US' });
  const data = parseBqJson<BitcoinBlock>(rows);
  return data[0];
};

// * 최근 비트코인 블록들 조회

interface FindBqBitcoinLastBlocksArgs {
  limit?: number;
  cursor?: string | null;
}

export const findBqBitcoinLastBlocks = async ({
  limit = 20,
  cursor = null,
}: FindBqBitcoinLastBlocksArgs = {}) => {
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
      FROM \`bigquery-public-data.crypto_bitcoin.blocks\`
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
    beforeNumber, // INT64 | null
    beforeHash, // STRING | null
    limit: Number(limit), // INT64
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

  const items = parseBqJson<BitcoinBlock>(rows);

  // next cursor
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

// * 비트코인 블록 해시로 조회
export const findBqBitcoinBlockByHash = async (
  blockHash: string,
): Promise<BitcoinBlock | null> => {
  const query = `
    SELECT TO_JSON_STRING(t) AS json
    FROM (
      SELECT *
      FROM \`bigquery-public-data.crypto_bitcoin.blocks\`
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

  const [block] = parseBqJson<BitcoinBlock>(rows);
  return block ?? null;
};

// * 비트코인 블록 넘버로 조회
export const findBqBitcoinBlockByNumber = async (
  blockNumber: number,
): Promise<BitcoinBlock | null> => {
  const query = `
    SELECT TO_JSON_STRING(t) AS json
    FROM (
      SELECT *
      FROM \`bigquery-public-data.crypto_bitcoin.blocks\`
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

  const [block] = parseBqJson<BitcoinBlock>(rows);
  return block ?? null;
};

// * 최근 비트코인 트랜잭션 조회
interface FindBqBitcoinLastTransactionsArgs {
  limit?: number;
  cursor?: string;
}

export const findBqBitcoinLastTransactions = async ({
  limit = 20,
  cursor,
}: FindBqBitcoinLastTransactionsArgs = {}) => {
  let beforeTs: string | null = null;
  let beforeHash: string | null = null;
  if (cursor) {
    const c = decodeTxCursor(cursor);
    beforeTs = c.beforeTs;
    beforeHash = c.beforeHash;
  }

  const query = `
    SELECT TO_JSON_STRING(t) AS json
    FROM (
      SELECT *
      FROM \`bigquery-public-data.crypto_bitcoin.transactions\`
      WHERE (
        @beforeTs IS NULL
      ) OR (
        block_timestamp < TIMESTAMP(@beforeTs)
        OR (block_timestamp = TIMESTAMP(@beforeTs) AND \`hash\` < @beforeHash)
      )
      ORDER BY block_timestamp DESC, \`hash\` DESC
      LIMIT @limit
    ) AS t
  `;
  const params = {
    beforeTs,
    beforeHash,
    limit: Number(limit),
  };
  const types = {
    beforeTs: 'STRING',
    beforeHash: 'STRING',
    limit: 'INT64',
  } as const;

  const [rows] = await bigQuery.query({
    query,
    params,
    types,
    location: 'US',
  });
  const items = parseBqJson<BitcoinTx>(rows);

  // 다음 페이지용 cursor
  let nextCursor: string | null = null;
  if (items.length === limit) {
    const last = items[items.length - 1];
    nextCursor = encodeTxCursor({
      beforeTs: last.block_timestamp,
      beforeHash: last.hash,
    });
  }

  return { items, cursor: nextCursor };
};

// * 비트코인 트랜잭션 블록 넘버로 조회 (block_number)
interface FindBqBitcoinByBlockNumberArgs {
  blockNumber: number;
  limit?: number;
  cursor?: string | null;
}

export const findBqBitcoinTransactionsByBlockNumber = async ({
  blockNumber,
  limit = 20,
  cursor = null,
}: FindBqBitcoinByBlockNumberArgs) => {
  let beforeTs: string | null = null;
  let beforeHash: string | null = null;

  if (cursor) {
    const c = decodeTxCursor(cursor);
    beforeTs = c.beforeTs;
    beforeHash = c.beforeHash;
  }

  const query = `
    SELECT TO_JSON_STRING(t) AS json
    FROM (
      SELECT *
      FROM \`bigquery-public-data.crypto_bitcoin.transactions\`
      WHERE block_number = @blockNumber
        AND (
          @beforeTs IS NULL
          OR block_timestamp < TIMESTAMP(@beforeTs)
          OR (block_timestamp = TIMESTAMP(@beforeTs) AND \`hash\` < @beforeHash)
        )
      ORDER BY block_timestamp DESC, \`hash\` DESC
      LIMIT @limit
    ) AS t
  `;

  const params = {
    blockNumber: Number(blockNumber), // INT64
    beforeTs, // STRING | null
    beforeHash, // STRING | null
    limit: Number(limit), // INT64
  };

  const types = {
    blockNumber: 'INT64',
    beforeTs: 'STRING',
    beforeHash: 'STRING',
    limit: 'INT64',
  } as const;

  const [rows] = await bigQuery.query({
    query,
    params,
    types,
    location: 'US',
  });

  const items = parseBqJson<BitcoinTx>(rows);

  let nextCursor: string | null = null;
  if (items.length === limit) {
    const last = items[items.length - 1];
    nextCursor = encodeTxCursor({
      beforeTs: last.block_timestamp,
      beforeHash: last.hash,
    });
  }

  return { items, cursor: nextCursor };
};

// * 비트코인 트랜잭션 블록 해시로 조회 (block_hash)
interface FindBqBitcoinByBlockHashArgs {
  blockHash: string;
  limit?: number;
  cursor?: string | null;
}

export const findBqBitcoinTransactionsByBlockHash = async ({
  blockHash,
  limit = 20,
  cursor = null,
}: FindBqBitcoinByBlockHashArgs) => {
  let beforeTs: string | null = null;
  let beforeHash: string | null = null;

  if (cursor) {
    const c = decodeTxCursor(cursor);
    beforeTs = c.beforeTs;
    beforeHash = c.beforeHash;
  }

  const query = `
    SELECT TO_JSON_STRING(t) AS json
    FROM (
      SELECT *
      FROM \`bigquery-public-data.crypto_bitcoin.transactions\`
      WHERE block_hash = @blockHash
        AND (
          @beforeTs IS NULL
          OR block_timestamp < TIMESTAMP(@beforeTs)
          OR (block_timestamp = TIMESTAMP(@beforeTs) AND \`hash\` < @beforeHash)
        )
      ORDER BY block_timestamp DESC, \`hash\` DESC
      LIMIT @limit
    ) AS t
  `;

  const params = {
    blockHash, // STRING
    beforeTs, // STRING | null
    beforeHash, // STRING | null
    limit: Number(limit),
  };

  const types = {
    blockHash: 'STRING',
    beforeTs: 'STRING',
    beforeHash: 'STRING',
    limit: 'INT64',
  } as const;

  const [rows] = await bigQuery.query({
    query,
    params,
    types,
    location: 'US',
  });

  const items = parseBqJson<BitcoinTx>(rows);

  let nextCursor: string | null = null;
  if (items.length === limit) {
    const last = items[items.length - 1];
    nextCursor = encodeTxCursor({
      beforeTs: last.block_timestamp,
      beforeHash: last.hash,
    });
  }

  return { items, cursor: nextCursor };
};

// * 비트코인 트랜잭션 주소로 조회 (inputs/outputs 주소 조인)
interface FindBqBitcoinByAddressArgs {
  address: string;
  limit?: number;
  cursor?: string | null;
  caseInsensitive?: boolean;
  // inOnly/outOnly 필터가 필요하면 옵션으로 제공
  inOnly?: boolean;
  outOnly?: boolean;
}

export const findBqBitcoinTransactionsByAddress = async ({
  address,
  limit = 20,
  cursor = null,
  caseInsensitive = false,
  inOnly = false,
  outOnly = false,
}: FindBqBitcoinByAddressArgs) => {
  let beforeTs: string | null = null;
  let beforeHash: string | null = null;

  if (cursor) {
    const c = decodeTxCursor(cursor);
    beforeTs = c.beforeTs;
    beforeHash = c.beforeHash;
  }

  const addrExpr = caseInsensitive ? 'LOWER(@address)' : '@address';

  // inOnly/outOnly에 따라 서브쿼리 구성
  const relCTE = (() => {
    const IN = `
      SELECT DISTINCT i.transaction_hash AS tx_hash
      FROM \`bigquery-public-data.crypto_bitcoin.inputs\` AS i,
           UNNEST(i.addresses) AS a
      WHERE ${caseInsensitive ? 'LOWER(a)' : 'a'} = ${addrExpr}
    `;
    const OUT = `
      SELECT DISTINCT o.transaction_hash AS tx_hash
      FROM \`bigquery-public-data.crypto_bitcoin.outputs\` AS o,
           UNNEST(o.addresses) AS a
      WHERE ${caseInsensitive ? 'LOWER(a)' : 'a'} = ${addrExpr}
    `;
    if (inOnly && !outOnly) return IN;
    if (outOnly && !inOnly) return OUT;
    return `${IN} UNION DISTINCT ${OUT}`;
  })();

  const query = `
    WITH rel AS (
      ${relCTE}
    )
    SELECT TO_JSON_STRING(t) AS json
    FROM (
      SELECT tr.*
      FROM \`bigquery-public-data.crypto_bitcoin.transactions\` AS tr
      JOIN rel ON rel.tx_hash = tr.\`hash\`
      WHERE (
        @beforeTs IS NULL
        OR tr.block_timestamp < TIMESTAMP(@beforeTs)
        OR (tr.block_timestamp = TIMESTAMP(@beforeTs) AND tr.\`hash\` < @beforeHash)
      )
      ORDER BY tr.block_timestamp DESC, tr.\`hash\` DESC
      LIMIT @limit
    ) AS t
  `;

  const params = {
    address,
    beforeTs,
    beforeHash,
    limit: Number(limit),
  };

  const types = {
    address: 'STRING',
    beforeTs: 'STRING',
    beforeHash: 'STRING',
    limit: 'INT64',
  } as const;

  const [rows] = await bigQuery.query({
    query,
    params,
    types,
    location: 'US',
  });

  const items = parseBqJson<BitcoinTx>(rows);

  let nextCursor: string | null = null;
  if (items.length === limit) {
    const last = items[items.length - 1];
    nextCursor = encodeTxCursor({
      beforeTs: last.block_timestamp,
      beforeHash: last.hash,
    });
  }

  return { items, cursor: nextCursor };
};

// * 비트코인 트랜잭션 해시로 조회
export const findOneBqBitcoinTransactionByHash = async (
  txHash: string,
): Promise<BitcoinTx | null> => {
  const query = `
    SELECT TO_JSON_STRING(t) AS json
    FROM (
      SELECT *
      FROM \`bigquery-public-data.crypto_bitcoin.transactions\`
      WHERE \`hash\` = @txHash
      LIMIT 1
    ) AS t
  `;

  const params = { txHash };
  const types = { txHash: 'STRING' } as const;

  const [rows] = await bigQuery.query({
    query,
    params,
    types,
    location: 'US',
  });

  if (!rows?.length) return null;

  const [item] = parseBqJson<BitcoinTx>(rows);
  return item ?? null;
};
