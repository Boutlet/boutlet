import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';

import { buildDepthTree } from './build-depth';
import type { DepthNode, ParsedCapabilities, ParsedServiceSection } from './parser.types';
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

const LINK_KEYS = new Set(['web', 'twitter', 'email'] as const);
const LINK_GROUP_LABEL = 'Links';

const linkLeaf = (s: { endpoint?: string; title: string }) => s.endpoint ?? s.title;

// ✅ 옵션 A: endpoint만 badge로 (요구사항대로 중간 뎁스 무시)
const linkRow = (title: string, endpointOrValue: string) =>
  `${LINK_GROUP_LABEL} • ${title} • ${endpointOrValue}`;

// ✅ 옵션 B(추천): badge가 구분되게 "Web: https://..." 로 만들기
// const linkRow = (title: string, endpointOrValue: string) =>
//   `${LINK_GROUP_LABEL} • ${title} • ${title}: ${endpointOrValue}`;

export function parseAgentServices(
  services: Service[] | undefined | null,
): ParsedCapabilities & {
  capabilitiesTree: DepthNode[];
  domainsTree: DepthNode[];
  byService: Array<
    ParsedServiceSection & {
      capabilitiesTree: DepthNode[];
      domainsTree: DepthNode[];
    }
  >;
} {
  const list = Array.isArray(services) ? services : [];

  const sections = list.map((svc) => {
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

    const capabilities = uniq(parsed.capabilities).filter(Boolean);
    const domains = uniq(parsed.domains).filter(Boolean);

    return {
      ...base,
      ...parsed,
      highlights: uniq(parsed.highlights),
      capabilities,
      domains,
      descriptions: uniq(parsed.descriptions).filter(Boolean),

      // ✅ 서비스별 tree도 "아코디언(그룹) -> badges" 형식으로 고정
      capabilitiesTree: buildDepthTree(capabilities),
      domainsTree: buildDepthTree(domains),
    };
  });

  const coreSections = sections.filter((s) => CAPABILITY_KEYS.has(s.key));

  const allCaps = uniq(sections.flatMap((s) => s.capabilities));
  const allDomains = uniq(sections.flatMap((s) => s.domains));

  // ✅ capabilitiesTree rows (links grouping)
  const capTreeRows = uniq(
    sections.flatMap((s) => {
      if (LINK_KEYS.has(s.key as any)) {
        const leaf = linkLeaf({ endpoint: s.endpoint, title: s.title });
        return [linkRow(s.title, leaf)];
      }
      return s.capabilities;
    }),
  );

  // ✅ 전체 tree: 2뎁스 고정(그룹 -> badges)
  const capabilitiesTree = buildDepthTree(capTreeRows);
  const domainsTree = buildDepthTree(allDomains);

  const capabilitiesSummary = uniq(
    coreSections
      .flatMap((s) => s.capabilities)
      .map((c) => humanizeLeaf(dedupeRepeatedLeaf(c)))
      .filter(Boolean),
  );

  const domainsSummary = uniq(
    allDomains.map((d) => humanizeDomainLeaf(d)).filter(Boolean),
  ).slice(0, 12);

  const highlights = uniq(
    sections.flatMap((s) => s.highlights.slice(0, 2).map((h) => `${s.title} · ${h}`)),
  );

  return {
    highlights,
    capabilities: allCaps,
    domains: allDomains,
    capabilitiesSummary,
    domainsSummary,
    capabilitiesTree,
    domainsTree,
    byService: sections,
    counts: {
      capabilities: allCaps.length,
      domains: allDomains.length,
    },
  };
}
