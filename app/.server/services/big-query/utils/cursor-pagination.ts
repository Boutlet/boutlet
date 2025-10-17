const b64url = {
  encode: (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString('base64url'),
  decode: <T = any>(token: string): T =>
    JSON.parse(Buffer.from(token, 'base64url').toString('utf8')),
};

// * 블록 목록 페이지네이션 커서 타입
type BlockCursorPayload = {
  beforeNumber: number; // 다음 페이지는 이 height '보다 작은' 블록들
  beforeHash: string; // 동률(=동일 height) 타이브레이커
};
export const encodeBlockCursor = (p: BlockCursorPayload) => b64url.encode(p);
export const decodeBlockCursor = (s: string): BlockCursorPayload =>
  b64url.decode<BlockCursorPayload>(s);

// * 트랜잭션 목록 페이지네이션 커서 타입
export type TxCursorPayload = {
  // 다음 페이지는 이 지점 "보다 더 오래된(older)" 데이터
  beforeTs: string; // ISO string (e.g. "2025-10-16T05:12:34.000Z")
  beforeHash: string;
};
export const encodeTxCursor = (p: TxCursorPayload) => b64url.encode(p);
export const decodeTxCursor = (s: string): TxCursorPayload =>
  b64url.decode<TxCursorPayload>(s);
