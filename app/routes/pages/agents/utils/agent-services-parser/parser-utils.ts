import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';

import type { ParsedServiceSection } from './parser.types';

type Service = Erc8004Agent['services'][number];

const toKey = (v: unknown) =>
  String(v ?? '')
    .trim()
    .toLowerCase();

const asStringArray = (v: unknown): string[] => {
  if (!v) return [];
  if (Array.isArray(v))
    return v
      .map(String)
      .map((s) => s.trim())
      .filter(Boolean);
  return [];
};

export const uniq = (xs: string[]) => Array.from(new Set(xs));

/**
 * "tool_interaction/workflow_automation" -> "Workflow automation"
 * "trade/swap/multisend/airdrop" -> "Trade • Swap • Multisend • Airdrop" (옵션)
 * "swap_quote" -> "Swap quote"
 */
export const humanizeToken = (raw: string) => {
  const s = raw.trim();
  if (!s) return s;

  // 숫자만 들어온 케이스(OASF skills/domains에 number) 방어
  if (/^\d+$/.test(s)) return s;

  const last = s.split('/').filter(Boolean).at(-1) ?? s;
  const spaced = last
    .replace(/[_:]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();

  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

export const humanizePath = (raw: string) => {
  const s = raw.trim();
  if (!s) return s;
  if (/^\d+$/.test(s)) return s;

  const parts = s.split('/').filter(Boolean).map(humanizeToken);

  // 너무 길면 마지막 2~3개만 쓰도록 줄이기(옵션)
  if (parts.length >= 4) {
    const tail = parts.slice(-2);
    return tail.join(' • ');
  }

  return parts.join(' • ');
};

export const SERVICE_TITLE: Record<string, string> = {
  mcp: 'MCP',
  a2a: 'A2A',
  oasf: 'OASF',
  web: 'Web',
  x402: 'x402',
  twitter: 'Twitter',
  email: 'Email',
  docs: 'Docs',
  api: 'API',
  rest: 'REST',
  custom: 'Custom',
  agentwallet: 'Agent Wallet',
};

export function getServiceNameKey(svc: Service) {
  // name/type 혼용 케이스까지 흡수
  const raw = svc.name ?? svc.type ?? '';
  return toKey(raw);
}

export function getEndpoint(svc: Service): string | undefined {
  const ep = svc.endpoint;
  if (typeof ep === 'string' && ep.trim()) return ep.trim();
  return undefined;
}

function getDescription(svc: Service): string[] {
  const d = svc.description;
  if (typeof d === 'string' && d.trim()) return [d.trim()];
  return [];
}

// MCP: mcpTools/tools, mcpPrompts/prompts, capabilities
export function parseMcp(
  svc: Service,
): Pick<
  ParsedServiceSection,
  'highlights' | 'capabilities' | 'domains' | 'descriptions'
> {
  const tools = uniq([...asStringArray(svc.mcpTools), ...asStringArray(svc.tools)]);

  const prompts = uniq([...asStringArray(svc.mcpPrompts), ...asStringArray(svc.prompts)]);

  const caps = uniq(asStringArray(svc.capabilities)).map(humanizeToken);

  const capabilities = [
    ...tools.map(humanizeToken),
    // prompts는 "대화용 프롬프트"라면 기능으로 넣거나, 섹션 별도로 보여도 됨
  ];

  const highlights: string[] = [];
  if (tools.length) highlights.push(`Tools ${tools.length}`);
  if (prompts.length) highlights.push(`Prompts ${prompts.length}`);
  if (caps.length) highlights.push(`Supports ${caps.join(', ')}`);

  return {
    highlights,
    capabilities,
    domains: [],
    descriptions: getDescription(svc),
  };
}

// A2A: a2aSkills/skills
export function parseA2a(
  svc: Service,
): Pick<
  ParsedServiceSection,
  'highlights' | 'capabilities' | 'domains' | 'descriptions'
> {
  const skills = uniq([...asStringArray(svc.a2aSkills), ...asStringArray(svc.skills)]);

  const capabilities = skills.map(humanizePath);

  const highlights: string[] = [];
  if (skills.length) highlights.push(`Skills ${skills.length}`);

  return {
    highlights,
    capabilities,
    domains: [],
    descriptions: getDescription(svc),
  };
}

// OASF: skills/domains
export function parseOasf(
  svc: Service,
): Pick<
  ParsedServiceSection,
  'highlights' | 'capabilities' | 'domains' | 'descriptions'
> {
  const skills = uniq(asStringArray(svc.skills));
  const domains = uniq(asStringArray(svc.domains));

  const highlights: string[] = [];
  if (skills.length) highlights.push(`Skills ${skills.length}`);
  if (domains.length) highlights.push(`Domains ${domains.length}`);

  return {
    highlights,
    capabilities: skills.map(humanizePath),
    domains: domains.map(humanizePath),
    descriptions: getDescription(svc),
  };
}

// 그 외: description/name/method 등을 "액션"으로 만들기
export function parseGeneric(
  svc: Service,
): Pick<
  ParsedServiceSection,
  'highlights' | 'capabilities' | 'domains' | 'descriptions'
> {
  // 예: { name: "market-top", method:"GET", description:"Top 10..." }
  const method = typeof svc.method === 'string' ? svc.method.toUpperCase() : '';
  const name = typeof svc.name === 'string' ? svc.name : '';
  const desc = typeof svc.description === 'string' ? svc.description.trim() : '';

  const caps: string[] = [];
  if (name) {
    const label = method ? `${method} ${name}` : name;
    caps.push(humanizeToken(label));
  }

  const highlights: string[] = [];
  const price = typeof svc.price === 'string' ? svc.price : '';
  if (price) highlights.push(`Price ${price}`);

  return {
    highlights,
    capabilities: uniq(caps),
    domains: [],
    descriptions: desc ? [desc] : [],
  };
}

export const humanizeLeaf = (raw: string) => {
  const s = String(raw ?? '').trim();
  if (!s) return s;

  // 숫자만 들어온 케이스(OASF skills/domains에 number) 방어
  if (/^\d+$/.test(s)) return s;

  // 1) 이미 humanizePath() 결과처럼 "A • B • C" 형태면 마지막만
  //    (• 앞뒤 공백이 있을 수도 있어서 정규식 split)
  if (s.includes('•')) {
    const parts = s
      .split(/\s*•\s*/g)
      .map((p) => p.trim())
      .filter(Boolean);
    const last = parts.at(-1) ?? s;
    const prev = parts.at(-2);

    // "X • X" 중복 제거
    const leaf = prev && prev === last ? prev : last;

    return humanizeToken(leaf);
  }

  // 2) "/" 경로면 마지막 토큰만
  const lastBySlash = s.split('/').filter(Boolean).at(-1) ?? s;

  // 3) ":" 구분이면 마지막 토큰만
  const lastByColon = lastBySlash.split(':').filter(Boolean).at(-1) ?? lastBySlash;

  return humanizeToken(lastByColon);
};

// "analytical_reasoning/analytical_reasoning" 같은 leaf 중복 제거
export const dedupeRepeatedLeaf = (raw: string) => {
  const s = raw.trim();
  if (!s) return s;
  if (/^\d+$/.test(s)) return s;

  const parts = s.split('/').filter(Boolean);
  if (parts.length >= 2) {
    const last = parts.at(-1);
    const prev = parts.at(-2);
    if (last && prev && last === prev) {
      // 마지막 중복 제거: .../x/x -> .../x
      parts.pop();
      return parts.join('/');
    }
  }
  return s;
};

export const humanizeDomainLeaf = (raw: string) => {
  const s = String(raw ?? '').trim();
  if (!s) return s;

  // 이미 "A • B • C" 형식이면 마지막만
  if (s.includes('•')) {
    const parts = s
      .split(/\s*•\s*/g)
      .map((p) => p.trim())
      .filter(Boolean);
    const leaf = parts.at(-1) ?? s;
    return humanizeToken(leaf);
  }

  // "/" 경로 케이스 방어
  const lastBySlash = s.split('/').filter(Boolean).at(-1) ?? s;

  return humanizeToken(lastBySlash);
};
