import { Language } from '~/common/config';
import { Meter, MeterLabel, MeterValue } from '~/components/ui/meter';
import { useLanguage } from '~/hooks/use-language';
import { useCachedTranslate } from '~/hooks/use-translate/use-cached-translate';
import { cn, cs } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';

interface Props {
  topic: Erc8004Agent['reviewSummaries'][number]['topics'][number];
}

export default function AgentReviewTopicMeter({ topic }: Props) {
  const [language] = useLanguage();
  const normalizedTopic = cs(topic.topic.replace(/[-_]/g, ' '));
  const [topicLabel] = useCachedTranslate(normalizedTopic, language);

  return (
    <Meter indicatorClassName="bg-primary/80" value={topic.scoreAvg} max={100}>
      <div className="flex items-center justify-between">
        <MeterLabel className="truncate">
          {topicLabel}
          {language !== Language.EN && language && (
            <span
              className={cn(
                'ml-1 text-xs font-normal tracking-tight text-foreground/60',
                { 'tracking-tighter': normalizedTopic.length > 18 },
              )}
            >
              ({normalizedTopic})
            </span>
          )}
        </MeterLabel>
        <MeterValue className="font-medium">
          {(_formattedValue, value) => `${value}`}
        </MeterValue>
      </div>
    </Meter>
  );
}
