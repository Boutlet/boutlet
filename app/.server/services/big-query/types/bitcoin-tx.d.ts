export interface BitcoinTx {
  hash: string;
  size: number;
  virtual_size: number;
  version: number;
  lock_time: number;
  block_hash: string;
  block_number: number;
  block_timestamp: string;
  block_timestamp_month: string;
  input_count: number;
  output_count: number;
  input_value: number;
  output_value: number;
  is_coinbase: boolean;
  fee: number;
  inputs: Input[];
  outputs: Output[];
}

export interface Input {
  index: number;
  spent_transaction_hash: string;
  spent_output_index: number;
  script_asm: string;
  script_hex: string;
  sequence: number;
  required_signatures: null;
  type: string;
  addresses: string[];
  value: number;
}

export interface Output {
  index: number;
  script_asm: string;
  script_hex: string;
  required_signatures: null;
  type: string;
  addresses: string[];
  value: number;
}
