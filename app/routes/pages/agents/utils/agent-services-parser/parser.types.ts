export type DepthNode = {
  label: string; // 1뎁스 그룹 표시용
  value: string; // stable key
  badges?: string[]; // ✅ 2뎁스 배지 리스트(아코디언 내부 가로 정렬)
  count?: number; // badges 개수
  single?: boolean; // ✅ "A" 처럼 1뎁스만 있었던 그룹 표시(아코디언 X)
};

// (선택) leaves가 string만이면 UI에서 키/라벨/정렬이 애매하면 확장 가능
export type DepthLeaf = {
  label: string; // UI 표시용
  value: string; // stable key
  count?: number; // 빈도(옵션)
};

/**
 * Service별 섹션
 */
export type ParsedServiceSection = {
  key: string; // "mcp" | "a2a" | "oasf" | "web" | ...
  title: string; // "MCP" ...
  endpoint?: string;

  highlights: string[];
  capabilities: string[]; // 기존 flat (호환 유지)
  domains: string[]; // 기존 flat (호환 유지)
  descriptions: string[];

  // ✅ NEW: UI용 depth 구조(최대 2뎁스)
  capabilitiesTree?: DepthNode[];
  domainsTree?: DepthNode[];
};

/**
 * 전체 합산 결과
 */
export type ParsedCapabilities = {
  highlights: string[];

  // 기존 flat (호환 유지)
  capabilities: string[];
  capabilitiesSummary: string[];
  domains: string[];
  domainsSummary: string[];

  // ✅ NEW: 전체 depth 구조(최대 2뎁스)
  capabilitiesTree?: DepthNode[];
  domainsTree?: DepthNode[];

  byService: ParsedServiceSection[];

  counts: {
    capabilities: number;
    domains: number;

    // (선택) tree 렌더링에서 “전체 노드/leaf 수” 같은 걸 쓰면 유용
    // capabilitiesLeaves?: number;
    // domainsLeaves?: number;
  };
};
