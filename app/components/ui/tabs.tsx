import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import * as React from 'react';

import { cn } from '~/lib/utils';

type TabsVariant = 'capsule' | 'underline' | 'capsule-underline';

type TabsContextType = {
  variant: TabsVariant;
};

const TabsContext = React.createContext<TabsContextType | null>(null);

const useTabs = () => {
  const context = React.useContext(TabsContext);

  if (!context) {
    throw new Error('useTabs must be used within a Tabs');
  }

  return context;
};

function Tabs({
  variant = 'capsule',
  className,
  ...props
}: React.ComponentProps<typeof BaseTabs.Root> & {
  variant?: TabsVariant;
}) {
  return (
    <TabsContext.Provider value={{ variant }}>
      <BaseTabs.Root
        data-slot="tabs"
        className={cn('flex flex-col gap-2', className)}
        {...props}
      />
    </TabsContext.Provider>
  );
}

function TabsList({
  className,
  indicatorClassName,
  children,
  ...props
}: React.ComponentProps<typeof BaseTabs.List> & {
  indicatorClassName?: string;
}) {
  const { variant } = useTabs();

  return (
    <BaseTabs.List
      data-slot="tabs-list"
      className={cn(
        'relative z-0 inline-flex h-9 w-fit items-center justify-center gap-x-1 p-1 text-muted-foreground',
        variant === 'capsule' ? 'rounded-lg bg-muted' : '',
        className,
      )}
      {...props}
    >
      {children}
      <TabIndicator className={indicatorClassName} />
    </BaseTabs.List>
  );
}

const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof BaseTabs.Tab>,
  React.ComponentPropsWithoutRef<typeof BaseTabs.Tab>
>(function TabsTrigger({ className, ...props }, ref) {
  return (
    <BaseTabs.Tab
      ref={ref}
      data-slot="tabs-trigger"
      className={cn(
        "[&_svg:not([class*='size-'])] z-1 flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1 text-sm text-nowrap whitespace-nowrap text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 data-selected:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
});

function TabIndicator({
  className,
  ...props
}: React.ComponentProps<typeof BaseTabs.Indicator>) {
  const { variant } = useTabs();

  return (
    <>
      {variant === 'capsule-underline' && (
        <BaseTabs.Indicator
          data-slot="tab-indicator"
          className={cn(
            'absolute left-0 w-(--active-tab-width) translate-x-(--active-tab-left) -translate-y-1/2 transition-all duration-300 ease-in-out',
            'top-1/2 -z-1 h-(--active-tab-height) bg-primary/5 shadow-sm dark:bg-primary/5',
          )}
          {...props}
        />
      )}
      <BaseTabs.Indicator
        data-slot="tab-indicator"
        className={cn(
          'absolute left-0 w-(--active-tab-width) translate-x-(--active-tab-left) -translate-y-1/2 transition-all duration-300 ease-in-out',
          variant === 'underline' || variant === 'capsule-underline'
            ? 'top-full z-10 h-px bg-primary'
            : 'top-1/2 -z-1 h-(--active-tab-height) rounded-md border bg-input shadow-sm',
          className,
        )}
        {...props}
      />
    </>
  );
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof BaseTabs.Panel>) {
  return (
    <BaseTabs.Panel
      data-slot="tabs-content"
      className={cn('flex-1 outline-none', className)}
      {...props}
    />
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
