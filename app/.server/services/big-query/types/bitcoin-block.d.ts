export interface BitcoinBlock {
  hash: string;
  size: number;
  stripped_size: number;
  weight: number;
  number: number;
  version: number;
  merkle_root: string;
  timestamp: string;
  timestamp_month: string;
  nonce: string;
  bits: string;
  coinbase_param: string;
  transaction_count: number;
}
