import { Tabs } from '@base-ui-components/react/tabs';
import { type ComponentProps, createContext, useContext } from 'react';

import { cn } from '~/lib/utils';

type SideTabPosition = 'left' | 'right';

interface SideTabsContext {
  position: SideTabPosition;
}

const SideTabsContext = createContext<SideTabsContext | null>(null);

const useSideTabs = () => {
  const context = useContext(SideTabsContext);
  if (!context) {
    throw new Error('useSideTabs must be used within a SideTabs');
  }
  return context;
};

// * SideTabRoot
interface SideTabRootProps extends Omit<ComponentProps<typeof Tabs.Root>, 'orientation'> {
  className?: string;
  position: SideTabPosition;
  orientation?: 'horizontal' | 'vertical';
}

export const SideTabs = ({
  className,
  position,
  orientation = 'vertical',
  ...props
}: SideTabRootProps) => {
  return (
    <SideTabsContext.Provider value={{ position }}>
      <Tabs.Root
        orientation={orientation}
        className={cn(
          'flex h-full gap-0',
          { 'flex-row-reverse': position === 'left' && orientation === 'vertical' },
          { 'flex-row': position === 'right' && orientation === 'vertical' },
          { 'flex-col': orientation === 'horizontal' },
          className,
        )}
        {...props}
      />
    </SideTabsContext.Provider>
  );
};

// * SideTabIndicator
interface SideTabIndicatorProps extends ComponentProps<typeof Tabs.Indicator> {
  className?: string;
}

export const SideTabIndicator = ({ className, ...props }: SideTabIndicatorProps) => {
  const { position } = useSideTabs();
  return (
    <Tabs.Indicator
      className={cn(
        'absolute top-0 z-[-1] h-[var(--active-tab-height)] w-10 rounded-md border bg-input shadow-sm',
        'translate-y-[var(--active-tab-top)] transition-all duration-200 ease-in-out',
        position === 'left' ? 'left-1' : 'right-1',
        className,
      )}
      {...props}
    />
  );
};

// * SideTabList
interface SideTabListProps extends ComponentProps<typeof Tabs.List> {
  children: React.ReactNode;
  className?: string;
}

export const SideTabList = ({ children, className, ...props }: SideTabListProps) => {
  return (
    <Tabs.List
      className={cn(
        'relative z-0 inline-flex h-fit flex-col items-center justify-center gap-1 rounded-lg bg-muted p-1 text-muted-foreground',
        className,
      )}
      {...props}
    >
      {children}
    </Tabs.List>
  );
};

// * SideTabPanel
interface SideTabPanelProps extends ComponentProps<typeof Tabs.Panel> {
  className?: string;
}

export const SideTabPanel = ({ className, ...props }: SideTabPanelProps) => {
  const { position } = useSideTabs();
  return (
    <Tabs.Panel
      className={cn(
        'h-full p-4',
        {
          'pr-1': position === 'right',
          'pl-1': position === 'left',
        },
        className,
      )}
      {...props}
    />
  );
};

// * SideTab
interface SideTabProps extends ComponentProps<typeof Tabs.Tab> {
  className?: string;
}

export const SideTab = ({ className, ...props }: SideTabProps) => {
  return (
    <Tabs.Tab
      className={cn(
        `[&_svg:not([class*='size-'])] z-[1] flex-1 items-center justify-center gap-1.5 rounded-md p-2 text-sm text-nowrap whitespace-nowrap text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-selected:text-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0`,
        className,
      )}
      {...props}
    />
  );
};
