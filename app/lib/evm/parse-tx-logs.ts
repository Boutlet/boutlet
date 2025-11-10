import { ethers } from 'ethers';

/** ─────────────────────────────
 * ERC-20 Event Types
 * ───────────────────────────── */
export interface Erc20TransferEvent {
  type: 'erc20_transfer';
  contract: string;
  from: string;
  to: string;
  value: bigint;
}

export interface Erc20ApprovalEvent {
  type: 'erc20_approval';
  contract: string;
  owner: string;
  spender: string;
  value: bigint;
}

export type Erc20Event = Erc20TransferEvent | Erc20ApprovalEvent;

/** ─────────────────────────────
 * ERC-721 Event Types
 * ───────────────────────────── */
export interface Erc721TransferEvent {
  type: 'erc721_transfer';
  contract: string;
  from: string;
  to: string;
  tokenId: bigint;
}

export interface Erc721ApprovalEvent {
  type: 'erc721_approval';
  contract: string;
  owner: string;
  approved: string;
  tokenId: bigint;
}

export interface Erc721ApprovalForAllEvent {
  type: 'erc721_approval_for_all';
  contract: string;
  owner: string;
  operator: string;
  approved: boolean;
}

export type Erc721Event =
  | Erc721TransferEvent
  | Erc721ApprovalEvent
  | Erc721ApprovalForAllEvent;

/** ─────────────────────────────
 * 통합 반환 타입
 * ───────────────────────────── */
export interface ParsedTokenLogsResult {
  erc20: Erc20Event[];
  erc721: Erc721Event[];
  /** ERC-721로 분류된 컨트랙트 주소 목록 */
  erc721Addrs: Set<string>;
}

const TOPIC = {
  Transfer: ethers.id('Transfer(address,address,uint256)'),
  Approval: ethers.id('Approval(address,address,uint256)'),
  ApprovalForAll: ethers.id('ApprovalForAll(address,address,bool)'),
};

const erc20Iface = new ethers.Interface([
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'event Approval(address indexed owner, address indexed spender, uint256 value)',
]);

const erc721Iface = new ethers.Interface([
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
  'event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId)',
  'event ApprovalForAll(address indexed owner, address indexed operator, bool approved)',
]);

function isTopic(hash: string | undefined, target: string) {
  return (hash ?? '').toLowerCase() === target.toLowerCase();
}

function isLikelyErc721Log(log: ethers.Log): boolean {
  const t0 = (log.topics?.[0] ?? '').toLowerCase();

  // Rule A: ApprovalForAll은 ERC-721 전용
  if (isTopic(t0, TOPIC.ApprovalForAll)) return true;

  // Rule B: Transfer / Approval 이면서 토픽이 4개(= tokenId indexed)
  if (
    (isTopic(t0, TOPIC.Transfer) || isTopic(t0, TOPIC.Approval)) &&
    log.topics.length === 4
  ) {
    return true;
  }

  // Rule C: Transfer / Approval 이면서 data가 비어있음(= tokenId가 data가 아니라 indexed로 간 형태)
  if (
    (isTopic(t0, TOPIC.Transfer) || isTopic(t0, TOPIC.Approval)) &&
    (log.data === '0x' || log.data === '0x0')
  ) {
    return true;
  }

  return false;
}

export function parseTokenLogs(
  receipt: ethers.TransactionReceipt,
): ParsedTokenLogsResult {
  const erc721Addrs = new Set<string>();

  // 1) 프리패스: 위 규칙으로 ERC-721 주소들을 식별
  for (const log of receipt.logs) {
    if (isLikelyErc721Log(log)) {
      erc721Addrs.add(log.address.toLowerCase());
    }
  }

  const erc721: Array<
    | {
        type: 'erc721_transfer';
        contract: string;
        from: string;
        to: string;
        tokenId: bigint;
      }
    | {
        type: 'erc721_approval';
        contract: string;
        owner: string;
        approved: string;
        tokenId: bigint;
      }
    | {
        type: 'erc721_approval_for_all';
        contract: string;
        owner: string;
        operator: string;
        approved: boolean;
      }
  > = [];

  const erc20: Array<
    | {
        type: 'erc20_transfer';
        contract: string;
        from: string;
        to: string;
        value: bigint;
      }
    | {
        type: 'erc20_approval';
        contract: string;
        owner: string;
        spender: string;
        value: bigint;
      }
  > = [];

  // 2) 파싱
  for (const log of receipt.logs) {
    const t0 = (log.topics?.[0] ?? '').toLowerCase();
    const addr = log.address.toLowerCase();

    try {
      if (erc721Addrs.has(addr)) {
        // ERC-721로 파싱
        if (isTopic(t0, TOPIC.Transfer)) {
          const p = erc721Iface.parseLog(log);
          erc721.push({
            type: 'erc721_transfer',
            contract: log.address,
            from: ethers.getAddress(p.args.from),
            to: ethers.getAddress(p.args.to),
            tokenId: p.args.tokenId,
          });
          continue;
        }
        if (isTopic(t0, TOPIC.Approval)) {
          const p = erc721Iface.parseLog(log);
          erc721.push({
            type: 'erc721_approval',
            contract: log.address,
            owner: ethers.getAddress(p.args.owner),
            approved: ethers.getAddress(p.args.approved),
            tokenId: p.args.tokenId,
          });
          continue;
        }
        if (isTopic(t0, TOPIC.ApprovalForAll)) {
          const p = erc721Iface.parseLog(log);
          erc721.push({
            type: 'erc721_approval_for_all',
            contract: log.address,
            owner: ethers.getAddress(p.args.owner),
            operator: ethers.getAddress(p.args.operator),
            approved: Boolean(p.args.approved),
          });
          continue;
        }
      } else {
        // ERC-20 후보
        if (isTopic(t0, TOPIC.Transfer)) {
          const p = erc20Iface.parseLog(log); // value는 data에 32바이트로 존재
          erc20.push({
            type: 'erc20_transfer',
            contract: log.address,
            from: ethers.getAddress(p.args.from),
            to: ethers.getAddress(p.args.to),
            value: p.args.value, // bigint
          });
          continue;
        }
        if (isTopic(t0, TOPIC.Approval)) {
          const p = erc20Iface.parseLog(log);
          erc20.push({
            type: 'erc20_approval',
            contract: log.address,
            owner: ethers.getAddress(p.args.owner),
            spender: ethers.getAddress(p.args.spender),
            value: p.args.value,
          });
          continue;
        }
      }
    } catch {
      // 디코딩 실패는 무시 (다음 로그로)
    }
  }

  return { erc20, erc721, erc721Addrs };
}
