import { Language } from '~/common/config';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '~/components/ui/accordion';
import { useLanguage } from '~/hooks/use-language';
import { useCachedTranslate } from '~/hooks/use-translate/use-cached-translate';
import { cn } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import { ERC_8004_SERVICES_DICTIONARY } from '~/routes/pages/agents/discover/data/erc8004-services-dictionary';
import useAgentsDiscoverLoaderData from '~/routes/pages/agents/discover/hooks/use-agents-discover-loader-data';
import type { DepthNode } from '~/routes/pages/agents/utils/agent-services-parser/parser.types';

import { useAgentDetailsStore } from '../../../stores/use-agent-details-store';

interface Props {
  agent: Erc8004Agent;
  className?: string;
}

export default function AgentServicesTree({ agent: _agent, className }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const { parsedServices } = useAgentDetailsStore();

  const domainsTree: DepthNode[] = parsedServices?.domainsTree ?? [];
  const capsTree: DepthNode[] = parsedServices?.capabilitiesTree ?? [];

  // ✅ 배지가 있는 그룹만 "아코디언 필요" → 기본 open
  const defaultOpenDomains = domainsTree
    .filter((n) => n.badges?.length)
    .map((n) => n.value);
  const defaultOpenCaps = capsTree.filter((n) => n.badges?.length).map((n) => n.value);

  return (
    <div
      className={cn('space-y-7 rounded-xl border bg-accent/30 p-4 @xl:p-6', className)}
    >
      {/* Domains */}
      <section className="space-y-3">
        <h3 className="text-sm font-medium text-foreground/80">
          {t.overview.capabilities.domains}
        </h3>

        {domainsTree.length === 0 ? (
          <p className="grid h-12 w-full place-items-center text-sm text-muted-foreground">
            {t.services.noDomains}
          </p>
        ) : (
          <div className="rounded-xl border bg-card px-4 py-1.5 @xl:px-5 @xl:py-2">
            <TreeAccordionList nodes={domainsTree} defaultOpen={defaultOpenDomains} />
          </div>
        )}
      </section>

      {/* Capabilities */}
      <section className="space-y-3">
        <h3 className="text-sm font-medium text-foreground/80">
          {t.overview.capabilities.capabilities}
        </h3>

        {capsTree.length === 0 ? (
          <p className="grid h-12 w-full place-items-center text-sm text-muted-foreground">
            {t.services.noCapabilities}
          </p>
        ) : (
          <div className="rounded-xl border bg-card px-5 py-2">
            <TreeAccordionList nodes={capsTree} defaultOpen={defaultOpenCaps} />
          </div>
        )}
      </section>
    </div>
  );
}

function TreeAccordionList({
  nodes,
  defaultOpen,
}: {
  nodes: DepthNode[];
  defaultOpen: string[];
}) {
  const [language] = useLanguage();

  return (
    <Accordion defaultValue={defaultOpen} multiple>
      {nodes
        .filter((node) => node.value !== 'links')
        .map((node) => {
          const badges = node.badges ?? [];
          const hasBadges = badges.length > 0;
          const isSingleRow = node.single && !hasBadges;

          // 1뎁스만 있는 그룹: 아코디언 없이 Row
          if (isSingleRow) {
            return (
              <div key={node.value} className="border-b py-3 last:border-b-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">
                    <TranslatedText text={node.label} language={language} />
                    {language !== Language.EN && (
                      <span className="ml-1 hidden text-xs font-normal tracking-tight text-muted-foreground @xl:inline">
                        ({node.label})
                      </span>
                    )}
                  </span>
                  {/* 단일 row는 count 의미가 약해서 기본 표시 안 함 (원하면 켜도 됨) */}
                  {/* <span className="text-xs text-muted-foreground">(1)</span> */}
                </div>
              </div>
            );
          }

          // badges가 있으면: 아코디언 + 배지 리스트
          return (
            <AccordionItem key={node.value} value={node.value}>
              <AccordionTrigger>
                <span className="flex items-center gap-2">
                  <span className="text-sm">
                    <TranslatedText text={node.label} language={language} />
                    {language !== Language.EN && (
                      <span
                        className={cn(
                          'ml-1 hidden text-xs font-normal tracking-tight text-muted-foreground @xl:inline',
                          { 'tracking-tighter': node.label.length > 14 },
                        )}
                      >
                        ({node.label})
                      </span>
                    )}
                  </span>
                  {/* {hasBadges ? (
                  <span className="text-xs text-muted-foreground">
                    ({node.count ?? badges.length})
                  </span>
                ) : null} */}
                </span>
              </AccordionTrigger>

              <AccordionContent className="mb-1">
                {node.label === 'Links' ? (
                  <LinkBadges badges={badges} className="" />
                ) : (
                  <Badges badges={badges} className="" />
                )}
              </AccordionContent>
            </AccordionItem>
          );
        })}
    </Accordion>
  );
}

function Badges({ badges, className }: { badges: string[]; className?: string }) {
  const [language] = useLanguage();
  if (!badges.length) return null;

  return (
    <ul className={cn('flex flex-wrap gap-2', className)}>
      {badges.map((b) => (
        <li
          key={b}
          className="inline-flex items-baseline rounded-full bg-accent px-3.5 py-1.25 text-sm text-accent-foreground/80"
        >
          <TranslatedText text={b} language={language} />
          {language !== Language.EN && (
            <span className="ml-1 hidden text-xs tracking-tighter text-muted-foreground @xl:inline">
              ({b})
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function LinkBadges({ badges, className }: { badges: string[]; className?: string }) {
  const [language] = useLanguage();
  if (!badges.length) return null;

  return (
    <ul className={cn('flex flex-wrap gap-2', className)}>
      {badges.map((b) => (
        <li
          key={b}
          className="inline-flex items-baseline rounded-full bg-accent px-3.5 py-1.25 text-sm text-accent-foreground/80"
        >
          <TranslatedText text={b} language={language} />
          <span className="ml-1 text-xs tracking-tighter text-muted-foreground">
            (
            {b.startsWith('https://x.com') || b.startsWith('https://www.x.com')
              ? 'X.com'
              : b.startsWith('http')
                ? 'Website'
                : 'Email'}
            )
          </span>
        </li>
      ))}
    </ul>
  );
}

function TranslatedText({ text, language }: { text: string; language: Language }) {
  const [translated] = useCachedTranslate(text, language);
  return ERC_8004_SERVICES_DICTIONARY[text.toLowerCase()]?.[language] ?? translated;
}
