interface DexTokenInfo {
  chainId: string;
  name: string;
  symbol: string;
  address: string;
}

export const dexTokenInfo: Record<string, DexTokenInfo[]> = {
  BTC: [
    {
      chainId: 'ethereum',
      name: 'Wrapped BTC',
      symbol: 'WBTC',
      address: '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599',
    },
    {
      chainId: 'ethereum',
      name: 'Coinbase Wrapped BTC',
      symbol: 'cbBTC',
      address: '0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf',
    },
    {
      chainId: 'base',
      name: 'Coinbase Wrapped BTC',
      symbol: 'cbBTC',
      address: '0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf',
    },
  ],
  ETH: [
    {
      chainId: 'ethereum',
      name: 'Ether',
      symbol: 'ETH',
      address: '0x0000000000000000000000000000000000000000',
    },
  ],
  SOL: [
    {
      chainId: 'solana',
      name: 'Wrapped Solana',
      symbol: 'WSOL',
      address: 'So11111111111111111111111111111111111111112',
    },
  ],
};

export const dexQuoteTokenInfo: Record<string, DexTokenInfo[]> = {
  USDC: [
    {
      chainId: 'ethereum',
      name: 'USDC',
      symbol: 'USDC',
      address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
    },
    {
      chainId: 'base',
      name: 'USDC',
      symbol: 'USDC',
      address: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
    },
    {
      chainId: 'solana',
      name: 'USDC',
      symbol: 'USDC',
      address: 'epjfwdd5aufqssqem2qn1xzybapc8g4weggkzwytdt1v',
    },
    {
      chainId: 'polygon',
      name: 'USDC',
      symbol: 'USDC',
      address: '0x3c499c542cef5e3811e1192ce70d8cc03d5c3359',
    },
    {
      chainId: 'optimism',
      name: 'USDC',
      symbol: 'USDC',
      address: '0x0b2c639c533813f4aa9d7837caf62653d097ff85',
    },
    {
      chainId: 'arbitrum',
      name: 'USDC',
      symbol: 'USDC',
      address: '0xaf88d065e77c8cc2239327c5edb3a432268e5831',
    },
  ],
  USDT: [
    {
      chainId: 'ethereum',
      name: 'Tether USDt',
      symbol: 'USDT',
      address: '0xdac17f958d2ee523a2206206994597c13d831ec7',
    },
    {
      chainId: 'base',
      name: 'Tether USDt',
      symbol: 'USDT',
      address: '0xfde4c96c8593536e31f229ea8f37b2ada2699bb2',
    },
    {
      chainId: 'solana',
      name: 'Tether USDt',
      symbol: 'USDT',
      address: 'es9vmfrzacermjfrf4h2fyd4kconky11mcce8benwnyb',
    },
    {
      chainId: 'polygon',
      name: 'Tether USDt',
      symbol: 'USDT',
      address: '0xc2132d05d31c914a87c6611c10748aeb04b58e8f',
    },
    {
      chainId: 'optimism',
      name: 'Tether USDt',
      symbol: 'USDT',
      address: '0x94b008aa00579c1307b0ef2c499ad98a8ce58e58',
    },
    {
      chainId: 'arbitrum',
      name: 'Tether USDt',
      symbol: 'USDT',
      address: '0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9',
    },
  ],
  WETH: [
    {
      chainId: 'ethereum',
      name: 'Wrapped Ether',
      symbol: 'WETH',
      address: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
    },
  ],
  SOL: [
    {
      chainId: 'solana',
      name: 'Wrapped Solana',
      symbol: 'WSOL',
      address: 'So11111111111111111111111111111111111111112',
    },
  ],
};
