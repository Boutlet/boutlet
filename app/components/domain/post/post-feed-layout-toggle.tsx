import { ListIcon, MasonryIcon } from '~/components/icons';
import { Toggle } from '~/components/ui/primitives/toggle';
import { ToggleGroup } from '~/components/ui/primitives/toggle-group';

export type PostFeedLayout = 'masonry' | 'list';
export function PostFeedLayoutToggle({
  layout,
  onLayoutChange,
}: {
  layout: PostFeedLayout;
  onLayoutChange: (layout: PostFeedLayout) => void;
}) {
  return (
    <ToggleGroup<PostFeedLayout>
      aria-label="피드 레이아웃"
      value={[layout]}
      onValueChange={(values) => {
        const nextLayout = values[0];
        if (nextLayout) onLayoutChange(nextLayout);
      }}
      attached={false}
      appearance="soft"
      tone="neutral"
      size="sm"
      className="shrink-0 gap-0.5 rounded-full border border-neutral-border p-1"
    >
      <Toggle
        value="list"
        aria-label="1줄 피드"
        title="1줄 피드"
        className="rounded-full bg-transparent px-0 shadow-none [--toggle-icon-size:1.125rem]"
      >
        <ListIcon />
      </Toggle>
      <Toggle
        value="masonry"
        aria-label="Masonry 피드"
        title="Masonry 피드"
        className="rounded-full bg-transparent px-0 shadow-none [--toggle-icon-size:1.125rem]"
      >
        <MasonryIcon />
      </Toggle>
    </ToggleGroup>
  );
}
