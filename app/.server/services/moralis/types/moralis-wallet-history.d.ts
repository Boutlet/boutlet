export interface MoralisWalletHistoryResponse {
  cursor: string;
  page_size: number;
  limit: number;
  result: MoralisWalletHistory[];
  page: number;
}

export interface MoralisWalletHistory {
  hash: string;
  nonce: string;
  transaction_index: string;
  from_address_entity: null | string;
  from_address_entity_logo: null;
  from_address: string;
  from_address_label: null | string;
  to_address_entity: null | string;
  to_address_entity_logo: null | string;
  to_address: null | string;
  to_address_label: null | string;
  value: string;
  gas: string;
  gas_price: string;
  receipt_cumulative_gas_used: string;
  receipt_gas_used: string;
  receipt_contract_address: null | string;
  receipt_status: string;
  block_timestamp: string;
  block_number: string;
  block_hash: string;
  transaction_fee: string;
  method_label: null | string;
  nft_transfers: NftTransfer[];
  erc20_transfers: Erc20Transfer[];
  native_transfers: NativeTransfer[];
  summary: string;
  possible_spam: boolean;
  category: string;
  contract_interactions?: ContractInteractions;
}

interface ContractInteractions {
  approvals: Approval[];
}

interface Approval {
  value: string;
  value_formatted: string;
  token: Token;
  spender: Spender;
}

interface Spender {
  address: string;
  address_label: string;
  entity: string;
  entity_logo: string;
}

interface Token {
  address: string;
  address_label: string;
  token_name: string;
  token_logo: string;
  token_symbol: string;
}

interface Erc20Transfer {
  token_name: string;
  token_symbol: string;
  token_logo: null | string;
  token_decimals: string;
  from_address_entity: null;
  from_address_entity_logo: null;
  from_address: string;
  from_address_label: null | string;
  to_address_entity: null | string;
  to_address_entity_logo: null | string;
  to_address: string;
  to_address_label: null | string;
  address: string;
  log_index: number;
  value: string;
  possible_spam: boolean;
  verified_contract: boolean;
  security_score: number | null;
  direction: string;
  value_formatted: string;
}

interface NativeTransfer {
  from_address_entity: null | string;
  from_address_entity_logo: null | string;
  from_address: string;
  from_address_label: null | string;
  to_address_entity: null | string;
  to_address_entity_logo: null | string;
  to_address: string;
  to_address_label: null | string;
  value: string;
  value_formatted: string;
  direction: string;
  internal_transaction: boolean;
  token_symbol: string;
  token_logo: string;
}

interface NftTransfer {
  log_index: number;
  value: string;
  contract_type: string;
  transaction_type: string;
  token_address: string;
  token_id: string;
  from_address_entity: null | string;
  from_address_entity_logo: null | string;
  from_address: string;
  from_address_label: null | string;
  to_address_entity: null | string;
  to_address_entity_logo: null | string;
  to_address: string;
  to_address_label: null | string;
  amount: string;
  operator: null | string;
  possible_spam: boolean;
  verified_collection: boolean;
  direction: string;
}
