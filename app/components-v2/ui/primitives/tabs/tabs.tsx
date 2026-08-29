import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { tabsVariants } from './tabs.variants';

const styles = tabsVariants();

export type TabsOrientation = BaseTabs.Root.Orientation;
export type TabsChangeEventReason = BaseTabs.Root.ChangeEventReason;
export type TabsChangeEventDetails = BaseTabs.Root.ChangeEventDetails;
export type TabsState = BaseTabs.Root.State;
export type TabsProps = BaseTabs.Root.Props & VariantProps<typeof tabsVariants>;

export function Tabs({ appearance, className, size, tone, ...props }: TabsProps) {
  const resolvedAppearance = appearance ?? 'pill';

  return (
    <BaseTabs.Root
      {...props}
      data-slot="tabs"
      data-appearance={resolvedAppearance}
      className={mergeStateClassName<BaseTabs.Root.State>(
        tabsVariants({ appearance: resolvedAppearance, size, tone }).root(),
        className,
      )}
    />
  );
}

export type TabsListState = BaseTabs.List.State;
export type TabsListProps = BaseTabs.List.Props;

export function TabsList({ className, ...props }: TabsListProps) {
  return (
    <BaseTabs.List
      {...props}
      data-slot="tabs-list"
      className={mergeStateClassName<BaseTabs.List.State>(styles.list(), className)}
    />
  );
}

export type TabsTabValue = BaseTabs.Tab.Value;
export type TabsTabActivationDirection = BaseTabs.Tab.ActivationDirection;
export type TabsTabPosition = BaseTabs.Tab.Position;
export type TabsTabSize = BaseTabs.Tab.Size;
export type TabsTabMetadata = BaseTabs.Tab.Metadata;
export type TabsTabState = BaseTabs.Tab.State;
export type TabsTabProps = BaseTabs.Tab.Props;

export function TabsTab({ className, ...props }: TabsTabProps) {
  return (
    <BaseTabs.Tab
      {...props}
      data-slot="tabs-tab"
      className={mergeStateClassName<BaseTabs.Tab.State>(styles.tab(), className)}
    />
  );
}

export type TabsIndicatorState = BaseTabs.Indicator.State;
export type TabsIndicatorProps = BaseTabs.Indicator.Props;

export function TabsIndicator({ className, ...props }: TabsIndicatorProps) {
  return (
    <BaseTabs.Indicator
      {...props}
      data-slot="tabs-indicator"
      className={mergeStateClassName<BaseTabs.Indicator.State>(
        styles.indicator(),
        className,
      )}
    />
  );
}

export type TabsPanelMetadata = BaseTabs.Panel.Metadata;
export type TabsPanelState = BaseTabs.Panel.State;
export type TabsPanelProps = BaseTabs.Panel.Props;

export function TabsPanel({ className, ...props }: TabsPanelProps) {
  return (
    <BaseTabs.Panel
      {...props}
      data-slot="tabs-panel"
      className={mergeStateClassName<BaseTabs.Panel.State>(styles.panel(), className)}
    />
  );
}
