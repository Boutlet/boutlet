import { ethers } from 'ethers';

import { evmProviderFromPools } from './ethers';

const UNISWAP_V3_POOL_ABI = [
  'function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)',
  'function token0() external view returns (address)',
  'function token1() external view returns (address)',
  'function fee() external view returns (uint24)',
  'function liquidity() external view returns (uint128)',
];

// sqrtPriceX96^2 / 2^192 를 JS number (또는 BigInt 기반)로 계산
function getPriceFromSqrtPriceX96(sqrtPriceX96: bigint): number {
  const numerator = sqrtPriceX96 * sqrtPriceX96; // BigInt
  const denominator = 1n << 192n; // 2^192 as BigInt

  // 정밀도를 위해 JS number로 변환 (고정밀 계산이 필요하면 decimal.js 같은 라이브러리 사용 추천)
  const price = Number(numerator) / Number(denominator);
  return price;
}

type GetUniswapV3PriceParams = {
  network: string;
  poolAddress: string;
  tokenA: string; // 우리가 기준으로 삼는 토큰 (분모)
  tokenB: string; // 상대 토큰 (분자)
};

/**
 * Uniswap V3 Pool에서 현재 가격 조회
 * @returns priceTokenBPerTokenA: 1 tokenA 당 tokenB 개수
 */
export async function getUniswapV3Price({
  network,
  poolAddress,
  tokenA,
  tokenB,
}: GetUniswapV3PriceParams): Promise<{
  priceTokenBPerTokenA: number;
  rawPrice: number; // slot0 기준 price = token1 / token0
  token0: string;
  token1: string;
}> {
  const provider = await evmProviderFromPools(network);
  const pool = new ethers.Contract(poolAddress, UNISWAP_V3_POOL_ABI, provider);

  // 풀에 저장된 token0, token1 확인
  const [onchainToken0, onchainToken1] = await Promise.all([
    pool.token0() as Promise<string>,
    pool.token1() as Promise<string>,
  ]);

  // slot0 조회 (ethers v6에서는 구조 분해가 가능)
  const slot0 = await pool.slot0();
  const sqrtPriceX96 = slot0.sqrtPriceX96 as bigint;

  // slot0 기준 가격: price = token1 / token0
  const rawPrice = getPriceFromSqrtPriceX96(sqrtPriceX96);

  let priceTokenBPerTokenA: number;

  // 주소 문자열은 소문자 비교 권장
  const t0 = onchainToken0.toLowerCase();
  const t1 = onchainToken1.toLowerCase();
  const a = tokenA.toLowerCase();
  const b = tokenB.toLowerCase();

  if (t0 === a && t1 === b) {
    // slot0 price = tokenB per tokenA
    priceTokenBPerTokenA = rawPrice;
  } else if (t0 === b && t1 === a) {
    // slot0 price = tokenA per tokenB → 우리가 원하는 건 tokenB per tokenA
    priceTokenBPerTokenA = 1 / rawPrice;
  } else {
    throw new Error(
      `Pool token0/token1 (${onchainToken0}, ${onchainToken1}) does not match given pair (${tokenA}, ${tokenB})`,
    );
  }

  return {
    priceTokenBPerTokenA,
    rawPrice,
    token0: onchainToken0,
    token1: onchainToken1,
  };
}
