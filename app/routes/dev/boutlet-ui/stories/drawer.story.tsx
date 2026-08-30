import {
  BellRingIcon,
  ChevronsUpIcon,
  FolderOpenIcon,
  Layers3Icon,
  PanelBottomOpenIcon,
  SlidersHorizontalIcon,
} from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components-v2/ui/primitives/button';
import {
  createDrawerHandle,
  Drawer,
  DrawerBackdrop,
  DrawerBody,
  DrawerClose,
  DrawerCloseButton,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerGrip,
  DrawerHeader,
  DrawerPanel,
  DrawerPopup,
  type DrawerPopupProps,
  DrawerPortal,
  type DrawerProps,
  type DrawerSnapPoint,
  DrawerTitle,
  DrawerTrigger,
  DrawerViewport,
  DrawerVirtualKeyboardProvider,
} from '~/components-v2/ui/primitives/drawer';
import { Input } from '~/components-v2/ui/primitives/input';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../components/component-preview';
import { StorySelectControl } from '../components/story-select-control';

type DrawerAppearance = NonNullable<DrawerPopupProps['appearance']>;
type DrawerDirection = NonNullable<DrawerProps['swipeDirection']>;
type DrawerSize = NonNullable<DrawerPopupProps['size']>;
type DrawerTone = NonNullable<DrawerPopupProps['tone']>;

type WorkspacePayload = {
  members: number;
  name: string;
};

const workspaceDrawerHandle = createDrawerHandle<WorkspacePayload>();
const snapPoints: DrawerSnapPoint[] = ['18rem', 1];

const appearanceOptions = [
  { label: 'Raised', value: 'raised' },
  { label: 'Soft', value: 'soft' },
] as const satisfies readonly { label: string; value: DrawerAppearance }[];

const directionOptions = [
  { label: 'Bottom', value: 'down' },
  { label: 'Top', value: 'up' },
  { label: 'Right', value: 'right' },
  { label: 'Left', value: 'left' },
] as const satisfies readonly { label: string; value: DrawerDirection }[];

const toneOptions = [
  { label: 'Neutral', value: 'neutral' },
  { label: 'Brand', value: 'brand' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: DrawerTone }[];

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: DrawerSize }[];

const workspaces = [
  { id: 'portfolio', members: 8, name: 'Portfolio' },
  { id: 'research', members: 14, name: 'Market research' },
] as const;

export function DrawerStory() {
  const [appearance, setAppearance] = useState<DrawerAppearance>('raised');
  const [direction, setDirection] = useState<DrawerDirection>('down');
  const [size, setSize] = useState<DrawerSize>('md');
  const [tone, setTone] = useState<DrawerTone>('neutral');
  const [snapPoint, setSnapPoint] = useState<DrawerSnapPoint | null>(snapPoints[0]);
  const [snapStatus, setSnapStatus] = useState('Compact snap point');
  const [workspaceStatus, setWorkspaceStatus] = useState('No workspace selected');

  return (
    <>
      <StorySection
        title="Directional drawer"
        description="Position follows Base UI's swipeDirection. Drag the grip or panel toward its edge to dismiss while appearance, tone, and responsive dimensions remain BUI variants."
      >
        <StoryControls>
          <StorySelectControl<DrawerDirection>
            label="Position"
            options={directionOptions}
            value={direction}
            onValueChange={setDirection}
          />
          <StorySelectControl<DrawerAppearance>
            label="Appearance"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<DrawerTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<DrawerSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto w-fit">
            <Drawer swipeDirection={direction}>
              <DrawerTrigger appearance="soft" tone="brand">
                <PanelBottomOpenIcon aria-hidden="true" />
                Open {directionOptions.find((item) => item.value === direction)?.label}
              </DrawerTrigger>

              <DrawerPanel appearance={appearance} size={size} tone={tone}>
                <DrawerContent>
                  <DrawerHeader>
                    <DrawerTitle>Portfolio activity</DrawerTitle>
                    <DrawerDescription>
                      Swipe toward the nearest screen edge or use a close control.
                    </DrawerDescription>
                  </DrawerHeader>
                  <DrawerBody className="grid gap-3">
                    {[
                      'Bitcoin allocation updated',
                      'Weekly report is ready',
                      'Two notes added',
                    ].map((activity) => (
                      <div
                        key={activity}
                        className="rounded-xl border border-border bg-surface px-4 py-3 font-semibold"
                      >
                        {activity}
                      </div>
                    ))}
                  </DrawerBody>
                  <DrawerFooter>
                    <DrawerClose appearance="outline" tone="neutral">
                      Close drawer
                    </DrawerClose>
                  </DrawerFooter>
                </DrawerContent>
              </DrawerPanel>
            </Drawer>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Snap points and virtual keyboard"
        description="The controlled snap point moves between a compact preview and full height. VirtualKeyboardProvider supplies keyboard inset behavior without changing drawers that do not use it."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <Drawer
              snapPoint={snapPoint}
              snapPoints={snapPoints}
              snapToSequentialPoints
              onSnapPointChange={(nextSnapPoint, details) => {
                setSnapPoint(nextSnapPoint);
                setSnapStatus(
                  `${nextSnapPoint === 1 ? 'Expanded' : 'Compact'} · ${details.reason}`,
                );
              }}
            >
              <DrawerTrigger appearance="outline" tone="neutral">
                <ChevronsUpIcon aria-hidden="true" />
                Open allocation sheet
              </DrawerTrigger>

              <DrawerVirtualKeyboardProvider>
                <DrawerPanel className="h-[calc(100dvh-1rem)]" size="lg" tone="brand">
                  <DrawerContent className="overflow-hidden">
                    <DrawerHeader className="border-b border-border pb-4">
                      <DrawerTitle>Allocation review</DrawerTitle>
                      <DrawerDescription>
                        Drag between the compact and expanded snap points.
                      </DrawerDescription>
                    </DrawerHeader>
                    <DrawerBody className="min-h-0 overflow-y-auto">
                      <label
                        className="mb-2 block text-xs font-bold text-foreground"
                        htmlFor="drawer-scenario-name"
                      >
                        Scenario name
                      </label>
                      <Input
                        id="drawer-scenario-name"
                        defaultValue="Balanced growth"
                        data-base-ui-swipe-ignore
                      />

                      <div className="mt-5 grid gap-2">
                        {Array.from({ length: 10 }, (_, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3"
                          >
                            <span className="font-semibold">
                              Asset signal {index + 1}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {index % 2 === 0 ? 'Included' : 'Review'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </DrawerBody>
                    <DrawerFooter className="border-t border-border bg-surface-raised">
                      <Button
                        appearance="ghost"
                        tone="neutral"
                        onClick={() => setSnapPoint(snapPoints[0])}
                      >
                        Compact
                      </Button>
                      <Button onClick={() => setSnapPoint(1)}>Expand</Button>
                    </DrawerFooter>
                  </DrawerContent>
                </DrawerPanel>
              </DrawerVirtualKeyboardProvider>
            </Drawer>

            <span className="text-xs font-semibold text-muted-foreground">
              {snapStatus}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Nested drawers"
        description="The child backdrop is omitted by Base UI. Parent surfaces react to data-nested-drawer-open, data-nested-drawer-swiping, and --nested-drawers without the legacy nested-dialogs class."
      >
        <PreviewCanvas>
          <div className="mx-auto w-fit">
            <Drawer>
              <DrawerTrigger appearance="outline" tone="neutral">
                <Layers3Icon aria-hidden="true" />
                Open drawer stack
              </DrawerTrigger>
              <DrawerPanel tone="brand">
                <DrawerContent>
                  <DrawerHeader>
                    <DrawerTitle>Account</DrawerTitle>
                    <DrawerDescription>
                      Review account settings in independently managed layers.
                    </DrawerDescription>
                  </DrawerHeader>
                  <DrawerBody>
                    <div className="rounded-xl border border-border bg-surface px-4 py-3">
                      Passkeys and two-factor authentication are enabled.
                    </div>
                  </DrawerBody>
                  <DrawerFooter>
                    <DrawerClose appearance="ghost" tone="neutral">
                      Done
                    </DrawerClose>
                    <Drawer>
                      <DrawerTrigger appearance="soft" tone="brand">
                        <SlidersHorizontalIcon aria-hidden="true" />
                        Security details
                      </DrawerTrigger>
                      <DrawerPanel appearance="soft" size="sm" tone="brand">
                        <DrawerContent>
                          <DrawerHeader>
                            <DrawerTitle>Security details</DrawerTitle>
                            <DrawerDescription>
                              Three devices are signed in to this account.
                            </DrawerDescription>
                          </DrawerHeader>
                          <DrawerBody className="text-muted-foreground">
                            MacBook Pro · iPhone · Recovery session
                          </DrawerBody>
                          <DrawerFooter>
                            <DrawerClose>Got it</DrawerClose>
                          </DrawerFooter>
                        </DrawerContent>
                      </DrawerPanel>
                    </Drawer>
                  </DrawerFooter>
                </DrawerContent>
              </DrawerPanel>
            </Drawer>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Detached triggers and typed payload"
        description="External triggers share one right-side Drawer through a typed handle. The explicit Portal, Backdrop, Viewport, Popup, Content, and Grip anatomy remains available."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-lg justify-items-center gap-4">
            <div className="flex flex-wrap justify-center gap-2">
              {workspaces.map((workspace) => (
                <DrawerTrigger
                  key={workspace.id}
                  id={`drawer-workspace-${workspace.id}`}
                  handle={workspaceDrawerHandle}
                  payload={{ members: workspace.members, name: workspace.name }}
                  appearance="outline"
                  tone="neutral"
                  size="sm"
                >
                  <FolderOpenIcon aria-hidden="true" />
                  {workspace.name}
                </DrawerTrigger>
              ))}
            </div>

            <Drawer<WorkspacePayload>
              handle={workspaceDrawerHandle}
              swipeDirection="right"
            >
              {({ payload }) => (
                <DrawerPortal>
                  <DrawerBackdrop />
                  <DrawerViewport>
                    <DrawerPopup appearance="soft" size="sm">
                      <DrawerGrip />
                      <DrawerCloseButton />
                      <DrawerContent>
                        <DrawerHeader>
                          <DrawerTitle>{payload?.name ?? 'Workspace'}</DrawerTitle>
                          <DrawerDescription>
                            {payload?.members ?? 0} collaborators currently have access.
                          </DrawerDescription>
                        </DrawerHeader>
                        <DrawerBody>
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <BellRingIcon aria-hidden="true" className="size-4" />
                            Weekly workspace digest is enabled.
                          </div>
                        </DrawerBody>
                        <DrawerFooter>
                          <DrawerClose
                            onClick={() =>
                              setWorkspaceStatus(
                                `${payload?.name ?? 'Workspace'} reviewed`,
                              )
                            }
                          >
                            Got it
                          </DrawerClose>
                        </DrawerFooter>
                      </DrawerContent>
                    </DrawerPopup>
                  </DrawerViewport>
                </DrawerPortal>
              )}
            </Drawer>

            <span className="text-xs font-semibold text-muted-foreground">
              {workspaceStatus}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
