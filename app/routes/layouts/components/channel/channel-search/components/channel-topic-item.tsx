import type { ChannelTopic } from '~/common/channel';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import { CHANNEL_TOPIC_EMOJI_MAP } from '../../channel-create-dialog/data/channel-topic-emoji';

interface Props {
  topic: ChannelTopic | 'ALL';
  selected?: boolean;
  onClick?: () => void;
}

export default function ChannelTopicItem({ topic, selected, onClick }: Props) {
  const { t } = useRootLoaderData();

  return (
    <Tooltip>
      <TooltipTrigger
        render={(props) => (
          <Button
            {...props}
            variant="outline"
            size="md"
            className={cn('transition-[background]', {
              'outline-1! -outline-offset-1!': selected,
            })}
            onClick={onClick}
            aria-selected={selected}
          >
            <p className="truncate overflow-hidden text-[13px]! whitespace-nowrap">
              <span className="mr-1 text-xs!">{CHANNEL_TOPIC_EMOJI_MAP[topic]}</span>
              {t.channel.topics[topic]}
            </p>
          </Button>
        )}
      />
      <TooltipContent side="bottom">{t.channel.topicDescriptions[topic]}</TooltipContent>
    </Tooltip>
  );
}
