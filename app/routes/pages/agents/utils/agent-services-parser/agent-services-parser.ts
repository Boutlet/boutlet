import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';

import type { ParsedCapabilities, ParsedServiceSection } from './parser.types';
import {
  dedupeRepeatedLeaf,
  getEndpoint,
  getServiceNameKey,
  humanizeDomainLeaf,
  humanizeLeaf,
  parseA2a,
  parseGeneric,
  parseMcp,
  parseOasf,
  SERVICE_TITLE,
  uniq,
} from './parser-utils';

type Service = Erc8004Agent['services'][number];

const CAPABILITY_KEYS = new Set(['mcp', 'a2a', 'oasf']);

export function parseAgentServices(
  services: Service[] | undefined | null,
): ParsedCapabilities {
  const list = Array.isArray(services) ? services : [];

  const sections: ParsedServiceSection[] = list.map((svc) => {
    const key = getServiceNameKey(svc);
    const title =
      SERVICE_TITLE[key] ??
      (String(svc.name ?? svc.type ?? 'Service').trim() || 'Service');

    const base: ParsedServiceSection = {
      key,
      title,
      endpoint: getEndpoint(svc),
      highlights: [],
      capabilities: [],
      domains: [],
      descriptions: [],
    };

    const parsed =
      key === 'mcp' || key.includes('mcp')
        ? parseMcp(svc)
        : key === 'a2a'
          ? parseA2a(svc)
          : key === 'oasf'
            ? parseOasf(svc)
            : parseGeneric(svc);

    return {
      ...base,
      ...parsed,
      // 항상 uniq 보장
      highlights: uniq(parsed.highlights),
      capabilities: uniq(parsed.capabilities).filter(Boolean),
      domains: uniq(parsed.domains).filter(Boolean),
      descriptions: uniq(parsed.descriptions).filter(Boolean),
    };
  });

  // capabilities는 "mcp/a2a/oasf" 섹션에서만 모은다 (Web/Twitter/Email 제외)
  const coreSections = sections.filter((s) => CAPABILITY_KEYS.has(s.key));

  // 전체 합치기(중복 제거)
  const allCaps = uniq(sections.flatMap((s) => s.capabilities));
  const allDomains = uniq(sections.flatMap((s) => s.domains));

  // 요약 capabilities: leaf만(마지막 토큰만) + 중복 leaf 정리 + 길이 상한(선택)
  const capabilitiesSummary = uniq(
    coreSections
      .flatMap((s) => s.capabilities)
      .map((c) => humanizeLeaf(dedupeRepeatedLeaf(c)))
      .filter(Boolean),
  );

  const domainsSummary = uniq(
    allDomains.map((d) => humanizeDomainLeaf(d)).filter(Boolean),
  ).slice(0, 12); // 최대 12개 등 제한

  // "헤드라인 칩"은 섹션별 핵심 요약만 모으는 게 좋음
  const highlights = uniq(
    sections.flatMap((s) => s.highlights.slice(0, 2).map((h) => `${s.title} · ${h}`)),
  );

  // UI에서 너무 길어지지 않게 여기서 상한을 걸 수도 있음(선호)
  // const capabilities = allCaps.slice(0, 24);
  // const domains = allDomains.slice(0, 12);

  return {
    highlights,
    capabilities: allCaps,
    domains: allDomains,
    capabilitiesSummary,
    domainsSummary,
    byService: sections,
    counts: {
      capabilities: allCaps.length,
      domains: allDomains.length,
    },
  };
}
