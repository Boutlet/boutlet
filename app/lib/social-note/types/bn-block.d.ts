export type MentionCandidate = {
  id: string; // handle
  display: string; // 표시명
  avatar?: {
    largeUrl?: string;
    blurhash?: string;
  };
};

export type MentionItem = {
  key?: string;
  title: string;
  onItemClick: () => void;
  // 우리가 추가로 넣을 데이터
  user: MentionCandidate;
};

// --------------------
// 2) BlockNote 블록 <-> SocialBlock 변환
// --------------------
// BlockNote의 내부 블록 타입은 "Block" 구조( id, type, content, props, children ... )를 가짐.
// 여기서는 "필드 대부분을 그대로 저장"하는 패턴을 사용.
type BNBlock = {
  id: string;
  type: string;
  props?: Record<string, unknown>;
  content?: unknown;
  children?: BNBlock[];
};
