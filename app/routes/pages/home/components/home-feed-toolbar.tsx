import { ListIcon, MasonryIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { Toggle } from '~/components/ui/primitives/toggle';
import { ToggleGroup } from '~/components/ui/primitives/toggle-group';

export type HomeFeedLayout = 'masonry' | 'list';

type HomeFeedToolbarProps = {
  layout: HomeFeedLayout;
  onLayoutChange: (layout: HomeFeedLayout) => void;
};

export function HomeFeedToolbar({ layout, onLayoutChange }: HomeFeedToolbarProps) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3">
      <div role="group" aria-label="피드 정렬" className="flex items-center gap-2">
        <Button
          type="button"
          tone="neutral"
          aria-pressed="true"
          className="h-10 rounded-full px-5 shadow-none"
        >
          추천
        </Button>
        <Button
          type="button"
          tone="neutral"
          appearance="outline"
          aria-pressed="false"
          className="h-10 rounded-full px-5"
        >
          최신
        </Button>
      </div>
      <ToggleGroup<HomeFeedLayout>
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
    </div>
  );
}
