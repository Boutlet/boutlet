export interface EthereumBlock {
  timestamp: string;
  number: number;
  hash: string;
  parent_hash: string;
  nonce: string;
  sha3_uncles: string;
  logs_bloom: string;
  transactions_root: string;
  state_root: string;
  receipts_root: string;
  miner: string;
  difficulty: number;
  total_difficulty: null;
  size: number;
  extra_data: string;
  gas_limit: number;
  gas_used: number;
  transaction_count: number;
  base_fee_per_gas: number;
  withdrawals_root: string;
  withdrawals: Withdrawal[];
  blob_gas_used: number;
  excess_blob_gas: number;
}

export interface Withdrawal {
  index: number;
  validator_index: number;
  address: string;
  amount: string;
}
