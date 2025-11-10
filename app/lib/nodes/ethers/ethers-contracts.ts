import { ethers } from 'ethers';

export interface TokenMetadata {
  address: string;
  name?: string;
  symbol?: string;
  decimals?: number; // ERC-20만 존재
  standard?: 'ERC20' | 'ERC721' | 'Unknown';
}

/**
 * 주어진 컨트랙트 주소에 대해 ERC-20 / ERC-721 메타데이터를 조회
 */
export async function evmTokenMetadata(
  provider: ethers.Provider,
  type: 'ERC20' | 'ERC721',
  address: string,
): Promise<TokenMetadata> {
  const erc20Abi = [
    'function name() view returns (string)',
    'function symbol() view returns (string)',
    'function decimals() view returns (uint8)',
  ];
  const erc721Abi = [
    'function name() view returns (string)',
    'function symbol() view returns (string)',
  ];

  const contractErc20 = new ethers.Contract(address, erc20Abi, provider);
  const contractErc721 = new ethers.Contract(address, erc721Abi, provider);

  if (type === 'ERC20') {
    try {
      const [name, symbol, decimals] = await Promise.all([
        contractErc20.name(),
        contractErc20.symbol(),
        contractErc20.decimals(),
      ]);
      return {
        address,
        name,
        symbol,
        decimals: Number(decimals),
        standard: 'ERC20',
      };
    } catch {
      return { address, standard: 'Unknown' };
    }
  } else if (type === 'ERC721') {
    try {
      const [name, symbol] = await Promise.all([
        contractErc721.name(),
        contractErc721.symbol(),
      ]);
      return {
        address,
        name,
        symbol,
        standard: 'ERC721',
      };
    } catch {
      return { address, standard: 'Unknown' };
    }
  }
  return { address, standard: 'Unknown' };
}
