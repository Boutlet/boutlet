import { useMemo } from 'react';

import { CHANNEL_TOPIC_CATEGORY_MAP, ChannelCategory } from '~/common/channel';
import { Button } from '~/components/ui/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, interpolate } from '~/lib/utils';

import { useChannelCreateStore } from '../../stores/use-channel-create-store';
import { CHANNEL_TOPIC_EMOJI_MAP } from '../data/channel-topic-emoji';

export default function ChannelCreateCategory() {
  const { t } = useRootLoaderData();
  const { selectedTopic } = useChannelCreateStore();

  const categories = useMemo(() => {
    return CHANNEL_TOPIC_CATEGORY_MAP[selectedTopic] ?? [];
  }, [selectedTopic]);

  return (
    <section className="mt-0 t:mt-12">
      <h2 className="text-[15px] text-foreground/60">
        {interpolate(t.channel.create.descriptions.category, {
          topic: `${CHANNEL_TOPIC_EMOJI_MAP[selectedTopic]} ${t.channel.topics[selectedTopic]}`,
        })}
      </h2>
      <div className="mt-4 flex flex-wrap gap-3 t:mt-6">
        {categories.map((category) => (
          <ChannelCreateCategoryItem key={category} category={category} />
        ))}
      </div>
    </section>
  );
}

function ChannelCreateCategoryItem({ category }: { category: ChannelCategory }) {
  const { t } = useRootLoaderData();
  const { selectedCategories, addSelectedCategory, removeSelectedCategory } =
    useChannelCreateStore();

  const handleClick = () => {
    if (selectedCategories.includes(category)) {
      removeSelectedCategory(category);
    } else {
      if (selectedCategories.length >= 3) return;
      addSelectedCategory(category);
    }
  };

  return (
    <Button
      key={category}
      variant="outline"
      size="md"
      className={cn(
        'h-10 flex-col items-start justify-center gap-1! hover:bg-primary/5',
        {
          'bg-primary/5 ring-2 ring-primary/50': selectedCategories.includes(category),
        },
      )}
      onClick={handleClick}
    >
      <h3 className="text-sm font-medium">{t.channel.channelCategories[category]}</h3>
    </Button>
  );
}
