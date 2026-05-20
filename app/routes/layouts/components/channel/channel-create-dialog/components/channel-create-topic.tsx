import { ChannelTopic } from '~/common/channel';
import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import { useChannelCreateStore } from '../../stores/use-channel-create-store';
import { CHANNEL_TOPIC_EMOJI_MAP } from '../data/channel-topic-emoji';

export default function ChannelCreateTopic() {
  const { t } = useRootLoaderData();

  return (
    <section className="mt-0 t:mt-12">
      <h2 className="text-[15px] text-foreground/60">
        {t.channel.create.descriptions.topic}
      </h2>
      <div className="mt-4 flex flex-wrap gap-3 t:mt-6">
        {Object.values(ChannelTopic).map((topic) => (
          <ChannelCreateTopicItem key={topic} topic={topic} />
        ))}
      </div>
    </section>
  );
}

function ChannelCreateTopicItem({ topic }: { topic: ChannelTopic }) {
  const { t } = useRootLoaderData();
  const { selectedTopic, setSelectedTopic, setSelectedCategories } =
    useChannelCreateStore();
  const handleClick = () => {
    if (selectedTopic === topic) return;
    setSelectedTopic(topic);
    setSelectedCategories([]);
  };

  return (
    <Button
      key={topic}
      variant="outline"
      size="md"
      className={cn(
        'h-16 flex-col items-start justify-center gap-1! hover:bg-primary/5',
        {
          'bg-primary/5 ring-2 ring-primary/50': selectedTopic === topic,
        },
      )}
      onClick={handleClick}
    >
      <h3 className="text-sm font-medium">{`${CHANNEL_TOPIC_EMOJI_MAP[topic]} ${t.channel.topics[topic]}`}</h3>
      <p className="text-xs font-normal text-foreground/60">
        {t.channel.topicDescriptions[topic]}
      </p>
    </Button>
  );
}
