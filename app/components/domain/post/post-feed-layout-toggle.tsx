import { cn } from 'tailwind-variants';

import { ListIcon, MasonryIcon } from '~/components/icons';
import { Toggle } from '~/components/ui/primitives/toggle';
import { ToggleGroup } from '~/components/ui/primitives/toggle-group';
import { useUiTranslation } from '~/lib/i18n';

export type PostFeedLayout = 'masonry' | 'list';
export function PostFeedLayoutToggle({
  layout,
  onLayoutChange,
  className,
}: {
  layout: PostFeedLayout;
  onLayoutChange: (layout: PostFeedLayout) => void;
  className?: string;
}) {
  const ui = useUiTranslation();
  return (
    <ToggleGroup<PostFeedLayout>
      aria-label={ui('posts.feedLayout_8a162')}
      value={[layout]}
      onValueChange={(values) => {
        const nextLayout = values[0];
        if (nextLayout) onLayoutChange(nextLayout);
      }}
      attached={false}
      appearance="soft"
      tone="neutral"
      size="sm"
      className={cn(
        'shrink-0 gap-0.5 rounded-full border border-neutral-border p-1',
        className,
      )}
    >
      <Toggle
        value="list"
        aria-label={ui('posts.listView_e4a28')}
        title={ui('posts.listView_e4a28')}
        className="rounded-full bg-transparent px-0 shadow-none [--toggle-icon-size:1.125rem]"
      >
        <ListIcon />
      </Toggle>
      <Toggle
        value="masonry"
        aria-label={ui('posts.masonryView_e10b5')}
        title={ui('posts.masonryView_e10b5')}
        className="rounded-full bg-transparent px-0 shadow-none [--toggle-icon-size:1.125rem]"
      >
        <MasonryIcon />
      </Toggle>
    </ToggleGroup>
  );
}
