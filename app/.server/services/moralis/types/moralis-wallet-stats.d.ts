export interface MoralisWalletStats {
  nfts: string;
  collections: string;
  transactions: Transfers;
  nft_transfers: Transfers;
  token_transfers: Transfers;
}

interface Transfers {
  total: string;
}
