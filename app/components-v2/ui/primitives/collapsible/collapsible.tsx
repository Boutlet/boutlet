import { Collapsible as BaseCollapsible } from '@base-ui/react/collapsible';
import { ChevronRightIcon } from 'lucide-react';
import type * as React from 'react';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { collapsibleVariants } from './collapsible.variants';

const styles = collapsibleVariants();

export type CollapsibleState = BaseCollapsible.Root.State;
export type CollapsibleChangeEventReason = BaseCollapsible.Root.ChangeEventReason;
export type CollapsibleChangeEventDetails = BaseCollapsible.Root.ChangeEventDetails;
export type CollapsibleTriggerState = BaseCollapsible.Trigger.State;
export type CollapsiblePanelState = BaseCollapsible.Panel.State;

export type CollapsibleProps = BaseCollapsible.Root.Props;

export function Collapsible({ className, ...props }: CollapsibleProps) {
  return (
    <BaseCollapsible.Root
      {...props}
      data-slot="collapsible"
      className={mergeStateClassName<BaseCollapsible.Root.State>(
        styles.root(),
        className,
      )}
    />
  );
}

export type CollapsibleTriggerProps = BaseCollapsible.Trigger.Props & {
  /** Replaces the default decorative indicator. Pass `null` to hide it. */
  indicator?: React.ReactNode;
};

export function CollapsibleTrigger({
  children,
  className,
  indicator,
  ...props
}: CollapsibleTriggerProps) {
  return (
    <BaseCollapsible.Trigger
      {...props}
      data-slot="collapsible-trigger"
      className={mergeStateClassName<BaseCollapsible.Trigger.State>(
        styles.trigger(),
        className,
      )}
    >
      {children}
      {indicator === undefined ? <CollapsibleIndicator /> : indicator}
    </BaseCollapsible.Trigger>
  );
}

export type CollapsibleIndicatorProps = React.ComponentPropsWithoutRef<'span'>;

export function CollapsibleIndicator({
  children,
  className,
  ...props
}: CollapsibleIndicatorProps) {
  return (
    <span
      {...props}
      data-slot="collapsible-indicator"
      aria-hidden="true"
      className={styles.indicator({ className })}
    >
      {children ?? (
        <ChevronRightIcon data-slot="collapsible-icon" className={styles.icon()} />
      )}
    </span>
  );
}

export type CollapsiblePanelProps = BaseCollapsible.Panel.Props;

export function CollapsiblePanel({ className, ...props }: CollapsiblePanelProps) {
  return (
    <BaseCollapsible.Panel
      {...props}
      data-slot="collapsible-panel"
      className={mergeStateClassName<BaseCollapsible.Panel.State>(
        styles.panel(),
        className,
      )}
    />
  );
}

export type CollapsibleContentProps = React.ComponentPropsWithoutRef<'div'>;

export function CollapsibleContent({ className, ...props }: CollapsibleContentProps) {
  return (
    <div
      {...props}
      data-slot="collapsible-content"
      className={styles.content({ className })}
    />
  );
}
