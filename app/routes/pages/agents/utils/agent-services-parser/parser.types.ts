export type ParsedServiceSection = {
  key: string; // "mcp" | "a2a" | "oasf" | "web" | ...
  title: string; // "MCP" ...
  endpoint?: string;

  // UI에서 바로 쓰기 좋은 데이터
  highlights: string[]; // ["Tools: 6", "Prompts: 2"] 같은 요약
  capabilities: string[]; // 정리된 기능 (tool/skill/etc)
  domains: string[]; // 정리된 도메인
  descriptions: string[]; // description 등
};

export type ParsedCapabilities = {
  highlights: string[]; // 전체 카드 상단 칩들 (e.g. "MCP Tools 6")
  capabilities: string[]; // 전체 기능 리스트 (dedup + 정렬)
  capabilitiesSummary: string[]; // MCP/A2A/OASF에서만 + leaf만
  domains: string[]; // 전체 도메인 리스트 (dedup + 정렬)
  domainsSummary: string[];
  byService: ParsedServiceSection[];

  // UI pagination/“more”에 도움
  counts: {
    capabilities: number;
    domains: number;
  };
};
