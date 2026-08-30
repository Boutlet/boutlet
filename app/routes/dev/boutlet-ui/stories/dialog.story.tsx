import { BellRingIcon, FolderOpenIcon, PencilIcon, Settings2Icon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components-v2/ui/primitives/button';
import {
  createDialogHandle,
  Dialog,
  DialogBackdrop,
  DialogBody,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  type DialogPopupProps,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  DialogViewport,
} from '~/components-v2/ui/primitives/dialog';
import { TextArea } from '~/components-v2/ui/primitives/text-area';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../components/component-preview';
import { StorySelectControl } from '../components/story-select-control';

type DialogAppearance = NonNullable<DialogPopupProps['appearance']>;
type DialogSize = NonNullable<DialogPopupProps['size']>;
type DialogTone = NonNullable<DialogPopupProps['tone']>;

type WorkspacePayload = {
  name: string;
  members: number;
};

const workspaceDialogHandle = createDialogHandle<WorkspacePayload>();

const appearanceOptions = [
  { label: 'Raised', value: 'raised' },
  { label: 'Soft', value: 'soft' },
] as const satisfies readonly { label: string; value: DialogAppearance }[];

const toneOptions = [
  { label: 'Neutral', value: 'neutral' },
  { label: 'Brand', value: 'brand' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: DialogTone }[];

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
  { label: 'Full', value: 'full' },
] as const satisfies readonly { label: string; value: DialogSize }[];

const workspaces = [
  { id: 'portfolio', name: 'Portfolio', members: 8 },
  { id: 'research', name: 'Market research', members: 14 },
] as const;

export function DialogStory() {
  const [appearance, setAppearance] = useState<DialogAppearance>('raised');
  const [size, setSize] = useState<DialogSize>('md');
  const [tone, setTone] = useState<DialogTone>('neutral');
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('Track the next rebalance window.');
  const [status, setStatus] = useState('No changes saved');
  const [workspaceStatus, setWorkspaceStatus] = useState('No workspace selected');

  return (
    <>
      <StorySection
        title="Editable modal"
        description="Content composes Portal, Backdrop, Viewport, Popup, and an accessible icon Close while preserving controlled state and Base UI change reasons."
      >
        <StoryControls>
          <StorySelectControl<DialogAppearance>
            label="Appearance"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<DialogTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<DialogSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <Dialog
              open={open}
              onOpenChange={(nextOpen, details) => {
                setOpen(nextOpen);
                setStatus(`${nextOpen ? 'Opened' : 'Closed'} · ${details.reason}`);
              }}
            >
              <DialogTrigger appearance="soft" tone="brand">
                <PencilIcon aria-hidden="true" />
                Edit portfolio note
              </DialogTrigger>

              <DialogContent appearance={appearance} size={size} tone={tone}>
                <DialogHeader>
                  <DialogTitle>Portfolio note</DialogTitle>
                  <DialogDescription>
                    Add context that collaborators will see beside this allocation.
                  </DialogDescription>
                </DialogHeader>

                <form
                  className="grid gap-5"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setStatus('Portfolio note saved');
                    setOpen(false);
                  }}
                >
                  <DialogBody className="grid gap-2">
                    <label
                      className="text-xs font-bold text-foreground"
                      htmlFor="dialog-note"
                    >
                      Note
                    </label>
                    <TextArea
                      id="dialog-note"
                      className="min-h-32"
                      placeholder="Write a portfolio note"
                      value={note}
                      onValueChange={setNote}
                    />
                  </DialogBody>

                  <DialogFooter>
                    <DialogClose appearance="outline" tone="neutral">
                      Cancel
                    </DialogClose>
                    <Button type="submit">Save note</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            <span className="text-xs font-semibold text-muted-foreground">{status}</span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Nested dialogs"
        description="A child Dialog automatically suppresses its backdrop. The parent Popup responds to Base UI's data-nested-dialog-open and --nested-dialogs values without the legacy utility class."
      >
        <PreviewCanvas>
          <div className="mx-auto w-fit">
            <Dialog>
              <DialogTrigger appearance="outline" tone="neutral">
                <BellRingIcon aria-hidden="true" />
                Notification settings
              </DialogTrigger>

              <DialogContent size="md" tone="brand">
                <DialogHeader>
                  <DialogTitle>Notification settings</DialogTitle>
                  <DialogDescription>
                    Choose how Boutlet keeps you informed about portfolio activity.
                  </DialogDescription>
                </DialogHeader>
                <DialogBody className="rounded-xl border border-border bg-surface px-4 py-3">
                  <p className="font-semibold">Weekly portfolio digest</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Every Monday at 09:00 · Seoul time
                  </p>
                </DialogBody>
                <DialogFooter>
                  <DialogClose appearance="ghost" tone="neutral">
                    Done
                  </DialogClose>

                  <Dialog>
                    <DialogTrigger appearance="soft" tone="brand">
                      <Settings2Icon aria-hidden="true" />
                      Customize
                    </DialogTrigger>
                    <DialogContent appearance="soft" size="sm" tone="brand">
                      <DialogHeader>
                        <DialogTitle>Customize digest</DialogTitle>
                        <DialogDescription>
                          Select the market signals included in your weekly summary.
                        </DialogDescription>
                      </DialogHeader>
                      <DialogBody className="grid gap-2 text-sm text-muted-foreground">
                        <span>Market movement · Enabled</span>
                        <span>Allocation drift · Enabled</span>
                        <span>Editorial picks · Disabled</span>
                      </DialogBody>
                      <DialogFooter>
                        <DialogClose>Apply preferences</DialogClose>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Detached triggers and typed payload"
        description="Several external triggers share one Dialog through a typed handle. The explicit anatomy remains available when Content is more composition than the screen needs."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-lg justify-items-center gap-4">
            <div className="flex flex-wrap justify-center gap-2">
              {workspaces.map((workspace) => (
                <DialogTrigger
                  key={workspace.id}
                  id={`workspace-${workspace.id}`}
                  handle={workspaceDialogHandle}
                  payload={{ name: workspace.name, members: workspace.members }}
                  appearance="outline"
                  tone="neutral"
                  size="sm"
                >
                  <FolderOpenIcon aria-hidden="true" />
                  {workspace.name}
                </DialogTrigger>
              ))}
            </div>

            <Dialog<WorkspacePayload> handle={workspaceDialogHandle}>
              {({ payload }) => (
                <DialogPortal>
                  <DialogBackdrop />
                  <DialogViewport>
                    <DialogPopup appearance="soft" size="sm">
                      <DialogCloseButton />
                      <DialogHeader>
                        <DialogTitle>{payload?.name ?? 'Workspace'}</DialogTitle>
                        <DialogDescription>
                          {payload?.members ?? 0} collaborators currently have access.
                        </DialogDescription>
                      </DialogHeader>
                      <DialogBody>
                        Workspace details were supplied by the trigger without coupling it
                        to this popup.
                      </DialogBody>
                      <DialogFooter>
                        <DialogClose
                          onClick={() =>
                            setWorkspaceStatus(`${payload?.name ?? 'Workspace'} reviewed`)
                          }
                        >
                          Got it
                        </DialogClose>
                      </DialogFooter>
                    </DialogPopup>
                  </DialogViewport>
                </DialogPortal>
              )}
            </Dialog>

            <span className="text-xs font-semibold text-muted-foreground">
              {workspaceStatus}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
