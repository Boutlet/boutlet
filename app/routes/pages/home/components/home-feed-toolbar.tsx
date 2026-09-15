import { cn } from 'tailwind-variants';

import { ListIcon, MasonryIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { Toggle } from '~/components/ui/primitives/toggle';
import { ToggleGroup } from '~/components/ui/primitives/toggle-group';

import { useHomeFeedToolbarScroll } from './use-home-feed-toolbar-scroll';

export type HomeFeedLayout = 'masonry' | 'list';

type HomeFeedToolbarProps = {
  layout: HomeFeedLayout;
  onLayoutChange: (layout: HomeFeedLayout) => void;
};

export function HomeFeedToolbar({ layout, onLayoutChange }: HomeFeedToolbarProps) {
  const { anchorRef, toolbarRef, mode, animate, anchorStyle, toolbarStyle } =
    useHomeFeedToolbarScroll();
  return (
    <div ref={anchorRef} style={anchorStyle}>
      <div
        ref={toolbarRef}
        data-feed-toolbar={mode}
        style={toolbarStyle}
        inert={mode === 'hidden' || undefined}
        aria-hidden={mode === 'hidden' || undefined}
        className={cn(
          'flex min-w-0 items-center justify-between gap-3 px-3 py-3',
          mode !== 'inline' &&
            'z-30 rounded-b-2xl bg-surface/85 shadow-sm ring-1 ring-border-subtle/60 backdrop-blur-xl backdrop-saturate-150',
          animate &&
            'transition-transform duration-200 ease-out motion-reduce:transition-none',
          mode === 'hidden' && 'pointer-events-none -translate-y-[calc(100%+0.75rem)]',
        )}
      >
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
    </div>
  );
}
