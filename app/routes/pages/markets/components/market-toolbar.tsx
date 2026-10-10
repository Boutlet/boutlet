import type { ReactNode } from 'react';
import { cn } from 'tailwind-variants';

import { useNativeShell } from '~/components/domain/native-shell-provider';
import { GridIcon, ListIcon } from '~/components/icons';
import { Toggle } from '~/components/ui/primitives/toggle';
import { ToggleGroup } from '~/components/ui/primitives/toggle-group';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { useScrollRevealToolbar } from '~/hooks/use-scroll-reveal-toolbar';
import { useUiTranslation } from '~/lib/i18n';
import type { MarketLayout } from '~/stores/use-market-view';

export function MarketToolbar({
  children,
  layout,
  onLayoutChange,
}: {
  children: ReactNode;
  layout: MarketLayout;
  onLayoutChange: (layout: MarketLayout) => void;
}) {
  const ui = useUiTranslation();
  const desktop = useDesktopQuery();
  const shell = useNativeShell();
  const isDesktop = desktop && !shell.available;
  const { anchorRef, toolbarRef, mode, animate, anchorStyle, toolbarStyle } =
    useScrollRevealToolbar({ enabled: isDesktop });

  return (
    <div ref={anchorRef} style={anchorStyle}>
      <div
        ref={toolbarRef}
        data-market-toolbar={mode}
        style={toolbarStyle}
        inert={mode === 'hidden' || undefined}
        aria-hidden={mode === 'hidden' || undefined}
        className={cn(
          'flex min-w-0 items-center justify-between gap-2 py-1 t:px-3 t:py-3',
          mode !== 'inline' &&
            'z-30 bg-background shadow-sm ring-1 ring-border-subtle/60 d:bg-surface/75 d:backdrop-blur-lg d:backdrop-saturate-100',
          animate &&
            'transition-transform duration-200 ease-out motion-reduce:transition-none',
          mode === 'hidden' && 'pointer-events-none -translate-y-[calc(100%+0.75rem)]',
        )}
      >
        {children}
        <ToggleGroup<MarketLayout>
          aria-label={ui('markets.layout')}
          value={[layout]}
          onValueChange={(values) => {
            if (values[0]) onLayoutChange(values[0]);
          }}
          attached={false}
          appearance="soft"
          tone="neutral"
          size="sm"
          className="hidden shrink-0 gap-0.5 rounded-full border border-neutral-border p-1 t:inline-flex"
        >
          <Toggle
            value="list"
            aria-label={ui('markets.listView')}
            title={ui('markets.listView')}
            className="rounded-full bg-transparent px-0 shadow-none [--toggle-icon-size:1.125rem]"
          >
            <ListIcon />
          </Toggle>
          <Toggle
            value="grid"
            aria-label={ui('markets.gridView')}
            title={ui('markets.gridView')}
            className="rounded-full bg-transparent px-0 shadow-none [--toggle-icon-size:1.125rem]"
          >
            <GridIcon />
          </Toggle>
        </ToggleGroup>
      </div>
    </div>
  );
}
