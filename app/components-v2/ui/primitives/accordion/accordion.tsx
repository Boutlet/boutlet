import { Accordion as BaseAccordion } from '@base-ui/react/accordion';
import { ChevronDownIcon } from 'lucide-react';
import type * as React from 'react';
import { cn } from 'tailwind-variants';

import { accordionVariants } from './accordion.variants';

type StateClassName<State> = string | ((state: State) => string | undefined);

const styles = accordionVariants();

function mergeStateClassName<State>(
  baseClassName: string,
  className: StateClassName<State> | undefined,
): StateClassName<State> {
  if (typeof className === 'function') {
    return (state) => cn(baseClassName, className(state));
  }

  return cn(baseClassName, className);
}

export type AccordionProps<Value = unknown> = BaseAccordion.Root.Props<Value>;

export function Accordion<Value = unknown>({
  className,
  ...props
}: AccordionProps<Value>) {
  return (
    <BaseAccordion.Root<Value>
      {...props}
      data-slot="accordion"
      className={mergeStateClassName<BaseAccordion.Root.State<Value>>(
        styles.root(),
        className,
      )}
    />
  );
}

export type AccordionItemProps = BaseAccordion.Item.Props;

export function AccordionItem({ className, ...props }: AccordionItemProps) {
  return (
    <BaseAccordion.Item
      {...props}
      data-slot="accordion-item"
      className={mergeStateClassName<BaseAccordion.Item.State>(styles.item(), className)}
    />
  );
}

export type AccordionHeaderProps = BaseAccordion.Header.Props;

export function AccordionHeader({ className, ...props }: AccordionHeaderProps) {
  return (
    <BaseAccordion.Header
      {...props}
      data-slot="accordion-header"
      className={mergeStateClassName<BaseAccordion.Header.State>(
        styles.header(),
        className,
      )}
    />
  );
}

export type AccordionTriggerProps = BaseAccordion.Trigger.Props & {
  /** Replaces the default decorative indicator. Pass `null` to hide it. */
  indicator?: React.ReactNode;
};

export function AccordionTrigger({
  children,
  className,
  indicator,
  ...props
}: AccordionTriggerProps) {
  return (
    <BaseAccordion.Trigger
      {...props}
      data-slot="accordion-trigger"
      className={mergeStateClassName<BaseAccordion.Trigger.State>(
        styles.trigger(),
        className,
      )}
    >
      {children}
      {indicator === undefined ? <AccordionIndicator /> : indicator}
    </BaseAccordion.Trigger>
  );
}

export type AccordionIndicatorProps = React.ComponentPropsWithoutRef<'span'>;

export function AccordionIndicator({
  children,
  className,
  ...props
}: AccordionIndicatorProps) {
  return (
    <span
      {...props}
      data-slot="accordion-indicator"
      aria-hidden="true"
      className={styles.indicator({ className })}
    >
      {children ?? (
        <ChevronDownIcon data-slot="accordion-icon" className={styles.icon()} />
      )}
    </span>
  );
}

export type AccordionPanelProps = BaseAccordion.Panel.Props;

export function AccordionPanel({ className, ...props }: AccordionPanelProps) {
  return (
    <BaseAccordion.Panel
      {...props}
      data-slot="accordion-panel"
      className={mergeStateClassName<BaseAccordion.Panel.State>(
        styles.panel(),
        className,
      )}
    />
  );
}

export type AccordionContentProps = React.ComponentPropsWithoutRef<'div'>;

export function AccordionContent({ className, ...props }: AccordionContentProps) {
  return (
    <div
      {...props}
      data-slot="accordion-content"
      className={styles.content({ className })}
    />
  );
}
