import { useEffect, useState } from 'react';

import { Language } from '~/common/config';
import { Button } from '~/components/ui/button';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { useLanguage } from '~/hooks/use-language';
import { useCachedTranslate } from '~/hooks/use-translate/use-cached-translate';
import { cn } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import { ERC_8004_SERVICES_DICTIONARY } from '~/routes/pages/agents/discover/data/erc8004-services-dictionary';
import useAgentsDiscoverLoaderData from '~/routes/pages/agents/discover/hooks/use-agents-discover-loader-data';

import {
  DetailsTab,
  useAgentDetailsStore,
} from '../../../stores/use-agent-details-store';

interface Props {
  agent: Erc8004Agent;
  onTabChange: (tab: string) => void;
  className?: string;
}

export default function AgentCapabilities({
  agent: _agent,
  onTabChange,
  className,
}: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const [language] = useLanguage();
  const { parsedServices } = useAgentDetailsStore();

  // ? Debug
  useEffect(() => {
    // console.log('parsed capabilities', parsedServices);
  }, [parsedServices]);

  return (
    <section className={className}>
      <div className="flex items-center justify-between">
        <h2 className="mb-2 flex items-center gap-1.5 pl-1 text-lg font-medium text-foreground/80">
          {t.overview.capabilities.heading}
        </h2>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => onTabChange(DetailsTab.SERVICES)}
        >
          {t.overview.capabilities.viewDetails}
        </Button>
      </div>

      <div className="min-h-24 space-y-6 rounded-lg border bg-accent/30 px-4 py-6 @2xl:px-4.5 @4xl:px-5">
        {parsedServices?.domainsSummary.length > 0 && (
          <AgentServicesSection
            heading={t.overview.capabilities.domains}
            services={parsedServices.domainsSummary}
            language={language}
            maxVisible={6}
          />
        )}
        {parsedServices?.capabilitiesSummary.length > 0 && (
          <AgentServicesSection
            heading={t.overview.capabilities.capabilities}
            services={parsedServices.capabilitiesSummary}
            language={language}
            maxVisible={12}
          />
        )}
        {!parsedServices?.capabilitiesSummary.length &&
          !parsedServices?.domainsSummary.length && (
            <p className="grid h-24 w-full place-items-center text-sm text-muted-foreground/80">
              {t.overview.capabilities.notYetSpecified}
            </p>
          )}
      </div>
    </section>
  );
}

interface AgentServicesSectionProps {
  heading: string;
  services: string[];
  language: Language;
  maxVisible: number;
  className?: string;
}

function AgentServicesSection({
  heading,
  services,
  language,
  maxVisible,
  className,
}: AgentServicesSectionProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className={className}>
      <h3 className="text-sm font-medium text-foreground/80">{heading}</h3>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {services.slice(0, maxVisible).map((service) => (
          <AgentService key={service} text={service} language={language} />
        ))}
        {services.length > maxVisible && (
          <PreviewCard open={open} onOpenChange={setOpen}>
            <PreviewCardTrigger
              delay={200}
              onClick={() => setOpen(!open)}
              render={(props) => (
                <div className="text-sm text-accent-foreground/80 select-none" {...props}>
                  +{services.length - maxVisible}
                </div>
              )}
            />
            <PreviewCardContent className="flex min-w-100 flex-wrap gap-2 p-6">
              {services.slice(maxVisible, services.length).map((service) => (
                <AgentService key={service} text={service} language={language} />
              ))}
            </PreviewCardContent>
          </PreviewCard>
        )}
      </div>
    </div>
  );
}

interface AgentServiceProps {
  text: string;
  language: Language;
  className?: string;
}

function AgentService({ text, language, className }: AgentServiceProps) {
  const [label] = useCachedTranslate(text, language !== Language.EN && language);

  return (
    <div
      className={cn(
        'inline-block rounded-full bg-accent px-3.5 py-1.25 text-sm text-accent-foreground/80',
        className,
      )}
    >
      {ERC_8004_SERVICES_DICTIONARY[text.toLowerCase()]?.[language] ?? label}
    </div>
  );
}
