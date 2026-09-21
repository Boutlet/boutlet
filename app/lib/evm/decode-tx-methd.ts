import { Interface, ParamType } from 'ethers';

import { uiText } from '~/lib/i18n';

export type TxKind = 'create' | 'transfer' | 'call';
export type StandardKind = 'erc20' | 'erc721' | 'erc1155' | 'common' | 'unknown';

export interface TxLike {
  to: string | null | undefined;
  data?: string | undefined;
  value?: string | bigint | number;
}

export interface DecodedArg {
  name: string;
  type: string;
  value: unknown;
}

export interface MethodDecodeResult {
  kind: TxKind;
  selector?: `0x${string}`;
  method?: string; // "transfer(address,uint256)" 등
  functionName?: string; // "transfer"
  args?: DecodedArg[]; // 표준 시그니처로 디코드
  standard?: StandardKind; // 추정 표준(erc20/erc721/erc1155 등)
  notes?: string;
}

/** 0x-hex 정규화 */
function normalizeHex(data?: string): string {
  if (!data) return '0x';
  return data.startsWith('0x') ? data.toLowerCase() : '0x' + data.toLowerCase();
}

/** 4-byte selector */
export function getSelector(data?: string): `0x${string}` | undefined {
  const hex = normalizeHex(data);
  if (hex === '0x' || hex.length < 10) return undefined;
  return ('0x' + hex.slice(2, 10)) as `0x${string}`;
}

/**
 * 표준 메서드 셀렉터 매핑
 * - value 타입은 "name(address,uint256)" 같은 서명과 표준 분류
 * - 이름 포함된 시그니처로 두면 파싱 시 인자 이름도 같이 나옵니다.
 */
const KNOWN_SELECTORS: Record<
  `0x${string}`,
  { signature: string; standard: StandardKind }
> = {
  // ---- ERC-20 (EIP-20)
  '0xa9059cbb': { signature: 'transfer(address to,uint256 value)', standard: 'erc20' },
  '0x095ea7b3': {
    signature: 'approve(address spender,uint256 value)',
    standard: 'erc20',
  },
  '0x23b872dd': {
    signature: 'transferFrom(address from,address to,uint256 value)',
    standard: 'erc20',
  },
  '0x70a08231': { signature: 'balanceOf(address account)', standard: 'erc20' },
  '0xdd62ed3e': {
    signature: 'allowance(address owner,address spender)',
    standard: 'erc20',
  },
  '0x18160ddd': { signature: 'totalSupply()', standard: 'erc20' },
  '0x313ce567': { signature: 'decimals()', standard: 'erc20' },
  '0x95d89b41': { signature: 'symbol()', standard: 'erc20' },
  '0x06fdde03': { signature: 'name()', standard: 'erc20' },

  // ---- ERC-721 (EIP-721)
  '0x6352211e': { signature: 'ownerOf(uint256 tokenId)', standard: 'erc721' },
  // "0x095ea7b3": { signature: "approve(address to,uint256 tokenId)", standard: "erc721" }, // approve 동일 셀렉터(오버로드 아님, 타입이 다름)
  '0x081812fc': { signature: 'getApproved(uint256 tokenId)', standard: 'erc721' },
  '0xa22cb465': {
    signature: 'setApprovalForAll(address operator,bool approved)',
    standard: 'erc721',
  },
  '0xe985e9c5': {
    signature: 'isApprovedForAll(address owner,address operator)',
    standard: 'erc721',
  },
  '0x42842e0e': {
    signature: 'safeTransferFrom(address from,address to,uint256 tokenId)',
    standard: 'erc721',
  },
  '0xb88d4fde': {
    signature: 'safeTransferFrom(address from,address to,uint256 tokenId,bytes data)',
    standard: 'erc721',
  },
  // "0x23b872dd": { signature: "transferFrom(address from,address to,uint256 tokenId)", standard: "erc721" },

  // ---- ERC-721 metadata (선택)
  '0x5b5e139f': { signature: 'tokenURI(uint256 tokenId)', standard: 'erc721' },

  // ---- ERC-1155 (EIP-1155)
  // "0xa22cb465": { signature: "setApprovalForAll(address operator,bool approved)", standard: "erc1155" },
  // "0xe985e9c5": { signature: "isApprovedForAll(address account,address operator)", standard: "erc1155" },
  '0xf242432a': {
    signature:
      'safeTransferFrom(address from,address to,uint256 id,uint256 amount,bytes data)',
    standard: 'erc1155',
  },
  '0x2eb2c2d6': {
    signature:
      'safeBatchTransferFrom(address from,address to,uint256[] ids,uint256[] amounts,bytes data)',
    standard: 'erc1155',
  },
  '0x00fdd58e': {
    signature: 'balanceOf(address account,uint256 id)',
    standard: 'erc1155',
  },
  '0x4e1273f4': {
    signature: 'balanceOfBatch(address[] accounts,uint256[] ids)',
    standard: 'erc1155',
  },

  // ---- Common ERC165
  '0x01ffc9a7': {
    signature: 'supportsInterface(bytes4 interfaceId)',
    standard: 'common',
  },
};

/**
 * ABI 없이도 표준 메서드는 디코드:
 * 1) 컨트랙트 생성/ETH 전송 판별
 * 2) 셀렉터가 표준 매핑에 있으면 해당 시그니처만 가진 Interface로 파싱 → args까지 복구
 * 3) 없으면 셀렉터만 반환
 */
export function decodeTxMethod(tx: TxLike): MethodDecodeResult {
  const data = normalizeHex(tx.data);
  const value = tx.value ?? 0;

  if (!tx.to) {
    return { kind: 'create', notes: 'tx.to === null → contract creation' };
  }
  if (data === '0x') {
    return { kind: 'transfer', notes: 'no calldata → plain ETH transfer' };
  }

  const selector = getSelector(data);
  if (!selector) {
    return { kind: 'call', notes: 'selector not found (calldata too short)' };
  }

  // 표준 매칭 시도
  const known = KNOWN_SELECTORS[selector];
  if (known) {
    try {
      const iface = new Interface([
        `function ${known.signature}` as unknown as ParamType,
      ]);
      const parsed = iface.parseTransaction({ data, value });
      const args: DecodedArg[] = parsed.fragment.inputs.map((inp, i) => ({
        name: inp.name || `arg${i}`,
        type: inp.format('full'),
        value: parsed.args[i],
      }));
      return {
        kind: 'call',
        selector,
        method: parsed.signature, // 예: "transfer(address,uint256)"
        functionName: parsed.name, // 예: "transfer"
        args,
        standard: known.standard,
      };
    } catch {
      // 파싱 실패 시 셀렉터만
      return {
        kind: 'call',
        selector,
        standard: known.standard,
        notes: uiText(
          'wallet.aStandardMatchedButParsingFailedNonstandardEncodingOrProxy_22083',
        ),
      };
    }
  }

  // 표준 매칭 실패 → 셀렉터만
  return {
    kind: 'call',
    selector,
    standard: 'unknown',
    notes: uiText('wallet.noMatchingErc20Erc721OrErc1155Selector_be109'),
  };
}
