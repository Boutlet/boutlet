import { FolderIcon, LayoutDashboardIcon, UserIcon } from 'lucide-react';
import { useState } from 'react';

import {
  ScrollArea,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from '~/components-v2/ui/primitives/scroll-area';
import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  type TabsProps,
  TabsTab,
} from '~/components-v2/ui/primitives/tabs';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../components/component-preview';
import { StorySelectControl } from '../components/story-select-control';

type TabsAppearance = NonNullable<TabsProps['appearance']>;
type TabsSize = NonNullable<TabsProps['size']>;
type TabsTone = NonNullable<TabsProps['tone']>;
type ActivationMode = 'automatic' | 'manual';
type WorkspaceTab = 'account' | 'overview' | 'projects';

const appearanceOptions = [
  { label: 'Pill', value: 'pill' },
  { label: 'Underline', value: 'underline' },
] as const satisfies readonly { label: string; value: TabsAppearance }[];

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: TabsSize }[];

const toneOptions = [
  { label: 'Brand', value: 'brand' },
  { label: 'Neutral', value: 'neutral' },
] as const satisfies readonly { label: string; value: TabsTone }[];

const activationOptions = [
  { label: 'Manual', value: 'manual' },
  { label: 'Automatic', value: 'automatic' },
] as const satisfies readonly { label: string; value: ActivationMode }[];

const workspacePanels = {
  overview: {
    eyebrow: 'Workspace pulse',
    title: 'Everything important, at a glance',
    description:
      'Review recent activity, portfolio movement, and saved market signals from one place.',
  },
  projects: {
    eyebrow: 'Active projects',
    title: 'Three reports are in progress',
    description:
      'Track research collections and weekly market reports shared with your workspace.',
  },
  account: {
    eyebrow: 'Account preferences',
    title: 'Your profile is up to date',
    description:
      'Manage connected accounts, security settings, notifications, and display preferences.',
  },
} as const;

const overflowTabs = [
  ['market', 'Market', 'Live market summaries and watchlist movement.'],
  ['portfolio', 'Portfolio', 'Allocation, performance, and account balances.'],
  ['activity', 'Activity', 'Transactions and workspace events.'],
  ['collectibles', 'Collectibles', 'Indexed collections and recent assets.'],
  ['alerts', 'Alerts', 'Saved price and activity notifications.'],
  ['reports', 'Reports', 'Scheduled and exported market reports.'],
  ['settings', 'Settings', 'Workspace behavior and visibility preferences.'],
] as const;

export function TabsStory() {
  const [value, setValue] = useState<WorkspaceTab>('overview');
  const [appearance, setAppearance] = useState<TabsAppearance>('pill');
  const [size, setSize] = useState<TabsSize>('md');
  const [tone, setTone] = useState<TabsTone>('brand');
  const [activationMode, setActivationMode] = useState<ActivationMode>('manual');
  const [changeReason, setChangeReason] = useState('Waiting for interaction');

  return (
    <>
      <StorySection
        title="Appearance and activation"
        description="Arrow keys always move focus. Manual mode activates with Enter or Space, while automatic mode activates as focus moves."
      >
        <StoryControls>
          <StorySelectControl<TabsAppearance>
            label="Appearance"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<TabsSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<TabsTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<ActivationMode>
            label="Activation"
            options={activationOptions}
            value={activationMode}
            onValueChange={setActivationMode}
          />
        </StoryControls>

        <PreviewCanvas>
          <Tabs
            className="mx-auto w-full max-w-2xl"
            value={value}
            appearance={appearance}
            size={size}
            tone={tone}
            onValueChange={(nextValue, details) => {
              setValue(nextValue as WorkspaceTab);
              setChangeReason(
                `${details.reason} · ${details.activationDirection} activation`,
              );
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList activateOnFocus={activationMode === 'automatic'}>
                <TabsTab value="overview">
                  <LayoutDashboardIcon aria-hidden="true" />
                  Overview
                </TabsTab>
                <TabsTab value="projects">
                  <FolderIcon aria-hidden="true" />
                  Projects
                </TabsTab>
                <TabsTab value="account">
                  <UserIcon aria-hidden="true" />
                  Account
                </TabsTab>
                <TabsIndicator />
              </TabsList>
              <span
                aria-live="polite"
                className="text-[0.6875rem] font-semibold text-muted-foreground"
              >
                {changeReason}
              </span>
            </div>

            <div className="relative grid min-h-44 overflow-hidden rounded-xl border border-border bg-surface-raised shadow-[0_14px_38px_-30px_rgb(15_23_42/0.48)]">
              {(Object.keys(workspacePanels) as WorkspaceTab[]).map((tabValue) => {
                const panel = workspacePanels[tabValue];

                return (
                  <TabsPanel
                    key={tabValue}
                    value={tabValue}
                    keepMounted
                    className="grid content-center p-6"
                  >
                    <p className="text-[0.6875rem] font-bold tracking-[0.08em] text-brand-text uppercase">
                      {panel.eyebrow}
                    </p>
                    <h3 className="mt-2 text-xl font-black tracking-[-0.025em] text-foreground">
                      {panel.title}
                    </h3>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                      {panel.description}
                    </p>
                  </TabsPanel>
                );
              })}
            </div>
          </Tabs>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Vertical orientation"
        description="Orientation changes the arrow-key axis, root flow, indicator geometry, and panel activation direction without a separate side-tabs component."
      >
        <PreviewCanvas>
          <Tabs
            className="mx-auto min-h-64 w-full max-w-2xl"
            defaultValue="profile"
            orientation="vertical"
            appearance="underline"
            tone="neutral"
          >
            <TabsList activateOnFocus>
              <TabsTab value="profile">Profile</TabsTab>
              <TabsTab value="security">Security</TabsTab>
              <TabsTab value="notifications">Notifications</TabsTab>
              <TabsTab value="billing" disabled>
                Billing
              </TabsTab>
              <TabsIndicator />
            </TabsList>

            <div className="relative grid min-w-0 flex-1 overflow-hidden rounded-xl border border-border bg-surface-raised">
              <TabsPanel value="profile" keepMounted className="p-6">
                <h3 className="font-bold text-foreground">Public profile</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Control the identity and information shown across Boutlet.
                </p>
              </TabsPanel>
              <TabsPanel value="security" keepMounted className="p-6">
                <h3 className="font-bold text-foreground">Account security</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Review active sessions, recovery methods, and connected accounts.
                </p>
              </TabsPanel>
              <TabsPanel value="notifications" keepMounted className="p-6">
                <h3 className="font-bold text-foreground">Notification channels</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Choose when market alerts and workspace updates should reach you.
                </p>
              </TabsPanel>
              <TabsPanel value="billing" keepMounted className="p-6">
                Billing settings are unavailable for this workspace.
              </TabsPanel>
            </div>
          </Tabs>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Scrollable tab list"
        description="Tabs.List can render as ScrollArea.Viewport, preserving the tablist semantics while exposing native horizontal overflow and the custom scrollbar."
      >
        <PreviewCanvas>
          <Tabs
            className="mx-auto w-full max-w-3xl"
            defaultValue="market"
            appearance="pill"
            size="sm"
          >
            <ScrollArea
              className="h-12 w-full rounded-[0.75rem] bg-neutral-soft"
              size="sm"
              tone="brand"
            >
              <TabsList
                activateOnFocus
                className="h-full items-start pb-3"
                render={<ScrollAreaViewport fade="horizontal" />}
              >
                {overflowTabs.map(([tabValue, label]) => (
                  <TabsTab key={tabValue} value={tabValue}>
                    {label}
                  </TabsTab>
                ))}
                <TabsIndicator />
              </TabsList>
              <ScrollAreaScrollbar orientation="horizontal" visibility="always">
                <ScrollAreaThumb />
              </ScrollAreaScrollbar>
            </ScrollArea>

            <div className="relative grid min-h-32 overflow-hidden rounded-xl border border-border bg-surface-raised">
              {overflowTabs.map(([tabValue, label, description]) => (
                <TabsPanel key={tabValue} value={tabValue} keepMounted className="p-5">
                  <h3 className="font-bold text-foreground">{label}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{description}</p>
                </TabsPanel>
              ))}
            </div>
          </Tabs>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
