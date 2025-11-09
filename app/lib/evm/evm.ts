import type { TransactionResponse } from 'ethers';

type EthBlock = {
  number: number;
  gasLimit: number;
  gasUsed: number;
};

export function calcEvmBlockUtilization(block: EthBlock) {
  if (!block.gasLimit) return 0;
  const ratio = ((block?.gasUsed ?? 0) / (block?.gasLimit ?? 1)) * 100;
  return Number(ratio.toFixed(2)); // 소수점 2자리까지
}

export type TxKind =
  | 'CONTRACT_CREATION'
  | 'ETH_TRANSFER'
  | 'NONCE_BUMP'
  | 'CONTRACT_CALL_LIKELY'
  | 'UNKNOWN';

const ZEROX = '0x';

// 일부 대표적인 ERC-20/721 메서드 셀렉터 매핑 (선택)
const METHOD_SIG_MAP: Record<string, string> = {
  '0xa9059cbb': 'erc20.transfer(address,uint256)',
  '0x095ea7b3': 'erc20.approve(address,uint256)',
  '0x23b872dd': 'erc20.transferFrom(address,address,uint256)',
  '0x70a08231': 'erc20.balanceOf(address)',
  '0x18160ddd': 'erc20.totalSupply()',
  '0x42842e0e': 'erc721.safeTransferFrom(address,address,uint256)',
};

// 4바이트 메서드 셀렉터 추출
function getMethodSelector(data: string | null | undefined): string | null {
  if (!data || data === ZEROX) return null;
  // 최소 "0x" + 8 hex = 10 chars
  if (data.length < 10 || !data.startsWith(ZEROX)) return null;
  return data.slice(0, 10).toLowerCase();
}

// 안전한 BigInt 변환
function toBigIntSafe(v: unknown): bigint {
  if (typeof v === 'bigint') return v;
  if (typeof v === 'number') return BigInt(v);
  if (typeof v === 'string') return BigInt(v);
  // ethers v6는 value가 대부분 string | bigint 형태
  try {
    return BigInt((v as any)?.toString?.() ?? '0');
  } catch {
    return 0n;
  }
}

export function classifyTxSync(tx: TransactionResponse): TxKind {
  // 1) 컨트랙트 생성 (요구사항)
  if (tx.to == null) return 'CONTRACT_CREATION';

  const hasData = !!tx.data && tx.data !== ZEROX;
  const value = toBigIntSafe(tx.value);

  // 2) data 없음
  if (!hasData) {
    if (value > 0n) return 'ETH_TRANSFER'; // EOA→EOA 가능성 높음
    if (value === 0n) return 'NONCE_BUMP'; // 가스가격 조정/nonce 올리기 등
  }

  // 3) data 있음
  if (hasData) {
    // 극히 드물게 EOA로 data 전송할 수 있으므로 라벨 분리
    // 수신자가 컨트랙트인지 동기 환경에서 확정 불가 → likely
    const sig = getMethodSelector(tx.data);
    if (sig && METHOD_SIG_MAP[sig]) {
      // 선택적으로: 메서드 시그니처가 ERC 규격이면 호출 가능성 매우 높음
      return 'CONTRACT_CALL_LIKELY';
    }
    // 시그니처를 몰라도 data가 있으면 호출 가능성 높음
    return 'CONTRACT_CALL_LIKELY';
  }

  return 'UNKNOWN';
}
