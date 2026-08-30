import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { LogOutIcon, PencilIcon, ShieldAlertIcon, Trash2Icon } from 'lucide-react';
import { useId, useState } from 'react';

import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogIcon,
  AlertDialogPopup,
  type AlertDialogPopupProps,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
  alertDialogVariants,
  AlertDialogViewport,
  createAlertDialogHandle,
} from '~/components-v2/ui/primitives/alert-dialog';
import { Button } from '~/components-v2/ui/primitives/button';
import { TextArea } from '~/components-v2/ui/primitives/text-area';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../components/component-preview';
import { StorySelectControl } from '../components/story-select-control';

type AlertDialogAppearance = NonNullable<AlertDialogPopupProps['appearance']>;
type AlertDialogSize = NonNullable<AlertDialogPopupProps['size']>;
type AlertDialogTone = NonNullable<AlertDialogPopupProps['tone']>;

type SessionPayload = {
  device: string;
  location: string;
};

const sessionDialogHandle = createAlertDialogHandle<SessionPayload>();
const nestedDialogStyles = alertDialogVariants({
  appearance: 'raised',
  size: 'md',
  tone: 'brand',
});

const appearanceOptions = [
  { label: 'Raised', value: 'raised' },
  { label: 'Soft', value: 'soft' },
] as const satisfies readonly {
  label: string;
  value: AlertDialogAppearance;
}[];

const toneOptions = [
  { label: 'Neutral', value: 'neutral' },
  { label: 'Brand', value: 'brand' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: AlertDialogTone }[];

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: AlertDialogSize }[];

const sessions = [
  { id: 'macbook', device: 'MacBook Pro', location: 'Seoul, KR' },
  { id: 'iphone', device: 'iPhone 17 Pro', location: 'Busan, KR' },
] as const;

export function AlertDialogStory() {
  const nestedDialogTitleId = useId();
  const [appearance, setAppearance] = useState<AlertDialogAppearance>('raised');
  const [size, setSize] = useState<AlertDialogSize>('md');
  const [tone, setTone] = useState<AlertDialogTone>('danger');
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('Draft is active');
  const [editorOpen, setEditorOpen] = useState(false);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [noteValue, setNoteValue] = useState('Review Q4 portfolio allocation');
  const [nestedStatus, setNestedStatus] = useState('Note draft is active');
  const [sessionStatus, setSessionStatus] = useState('No session selected');

  return (
    <>
      <StorySection
        title="Destructive confirmation"
        description="The first action is the safe choice, so keyboard focus lands on Cancel by default. Clicking the backdrop cannot dismiss an Alert Dialog."
      >
        <StoryControls>
          <StorySelectControl<AlertDialogAppearance>
            label="Appearance"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<AlertDialogTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<AlertDialogSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <AlertDialog
              open={open}
              onOpenChange={(nextOpen, details) => {
                setOpen(nextOpen);
                setStatus(`${nextOpen ? 'Opened' : 'Closed'} · ${details.reason}`);
              }}
            >
              <AlertDialogTrigger appearance="soft" tone="danger">
                <Trash2Icon aria-hidden="true" />
                Discard draft
              </AlertDialogTrigger>

              <AlertDialogContent appearance={appearance} size={size} tone={tone}>
                <AlertDialogHeader>
                  <AlertDialogIcon>
                    <Trash2Icon />
                  </AlertDialogIcon>
                  <AlertDialogHeading>
                    <AlertDialogTitle>Discard this draft?</AlertDialogTitle>
                    <AlertDialogDescription>
                      The unpublished changes will be removed permanently. This action
                      cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeading>
                </AlertDialogHeader>

                <AlertDialogFooter>
                  <AlertDialogClose appearance="outline" tone="neutral">
                    Keep draft
                  </AlertDialogClose>
                  <AlertDialogClose
                    appearance="solid"
                    tone="danger"
                    onClick={() => setStatus('Draft discarded')}
                  >
                    Discard draft
                  </AlertDialogClose>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <span className="text-xs font-semibold text-muted-foreground">{status}</span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Nested close confirmation"
        description="Closing a parent Dialog with unsaved text opens a nested Alert Dialog. Base UI supplies --nested-dialogs and data-nested-dialog-open; no nested-dialogs utility class is used."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <BaseDialog.Root
              open={editorOpen}
              onOpenChange={(nextOpen) => {
                if (!nextOpen && noteValue.trim()) {
                  setConfirmationOpen(true);
                  return;
                }

                setNoteValue('');
                setEditorOpen(nextOpen);
              }}
            >
              <BaseDialog.Trigger render={<Button appearance="soft" tone="brand" />}>
                <PencilIcon aria-hidden="true" />
                Edit portfolio note
              </BaseDialog.Trigger>

              <BaseDialog.Portal>
                <BaseDialog.Backdrop
                  data-slot="nested-dialog-backdrop"
                  className={nestedDialogStyles.backdrop()}
                />
                <BaseDialog.Viewport
                  data-slot="nested-dialog-viewport"
                  className={nestedDialogStyles.viewport()}
                >
                  <BaseDialog.Popup
                    data-slot="nested-dialog-popup"
                    className={nestedDialogStyles.popup({ className: 'gap-5' })}
                  >
                    <div className="space-y-1.5">
                      <BaseDialog.Title
                        id={nestedDialogTitleId}
                        className="text-lg leading-6 font-bold tracking-[-0.02em] text-foreground"
                      >
                        Portfolio note
                      </BaseDialog.Title>
                      <BaseDialog.Description className="text-sm leading-5.5 text-muted-foreground">
                        Add a short note that will be shown with this allocation.
                      </BaseDialog.Description>
                    </div>

                    <form
                      className="grid gap-4"
                      onSubmit={(event) => {
                        event.preventDefault();
                        setNestedStatus('Note saved');
                        setNoteValue('');
                        setEditorOpen(false);
                      }}
                    >
                      <TextArea
                        aria-labelledby={nestedDialogTitleId}
                        className="min-h-32"
                        controlSize="md"
                        placeholder="Write a portfolio note"
                        resize="vertical"
                        value={noteValue}
                        onValueChange={setNoteValue}
                      />

                      <div className="flex flex-col-reverse gap-2.5 t:flex-row t:justify-end">
                        <BaseDialog.Close
                          render={<Button appearance="outline" tone="neutral" />}
                        >
                          Cancel
                        </BaseDialog.Close>
                        <Button type="submit">Save note</Button>
                      </div>
                    </form>
                  </BaseDialog.Popup>
                </BaseDialog.Viewport>
              </BaseDialog.Portal>

              <AlertDialog open={confirmationOpen} onOpenChange={setConfirmationOpen}>
                <AlertDialogContent size="sm" tone="danger">
                  <AlertDialogHeader>
                    <AlertDialogIcon>
                      <Trash2Icon />
                    </AlertDialogIcon>
                    <AlertDialogHeading>
                      <AlertDialogTitle>Discard this note?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Your unsaved portfolio note will be permanently lost.
                      </AlertDialogDescription>
                    </AlertDialogHeading>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogClose appearance="outline" tone="neutral">
                      Go back
                    </AlertDialogClose>
                    <Button
                      tone="danger"
                      onClick={() => {
                        setConfirmationOpen(false);
                        setEditorOpen(false);
                        setNoteValue('');
                        setNestedStatus('Note discarded');
                      }}
                    >
                      Discard note
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </BaseDialog.Root>

            <span className="text-xs font-semibold text-muted-foreground">
              {nestedStatus}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Detached triggers and typed payload"
        description="Several triggers can open one shared Alert Dialog. The handle keeps each session payload typed while the explicit Portal, Backdrop, Viewport, and Popup anatomy remains available."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-lg justify-items-center gap-4">
            <div className="flex flex-wrap justify-center gap-2">
              {sessions.map((session) => (
                <AlertDialogTrigger
                  key={session.id}
                  id={`session-${session.id}`}
                  handle={sessionDialogHandle}
                  payload={{ device: session.device, location: session.location }}
                  appearance="outline"
                  tone="danger"
                  size="sm"
                >
                  <LogOutIcon aria-hidden="true" />
                  Sign out {session.device}
                </AlertDialogTrigger>
              ))}
            </div>

            <AlertDialog<SessionPayload>
              handle={sessionDialogHandle}
              onOpenChange={(nextOpen, details) => {
                if (!nextOpen) {
                  setSessionStatus(`Closed · ${details.reason}`);
                }
              }}
            >
              {({ payload }) => (
                <AlertDialogPortal>
                  <AlertDialogBackdrop />
                  <AlertDialogViewport>
                    <AlertDialogPopup appearance="soft" size="sm" tone="danger">
                      <AlertDialogHeader>
                        <AlertDialogIcon>
                          <ShieldAlertIcon />
                        </AlertDialogIcon>
                        <AlertDialogHeading>
                          <AlertDialogTitle>
                            Sign out {payload?.device ?? 'this device'}?
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            {payload?.location ?? 'Unknown location'} will lose access to
                            this account immediately.
                          </AlertDialogDescription>
                        </AlertDialogHeading>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogClose appearance="ghost" tone="neutral">
                          Cancel
                        </AlertDialogClose>
                        <AlertDialogClose
                          tone="danger"
                          onClick={() =>
                            setSessionStatus(`${payload?.device ?? 'Device'} signed out`)
                          }
                        >
                          Sign out
                        </AlertDialogClose>
                      </AlertDialogFooter>
                    </AlertDialogPopup>
                  </AlertDialogViewport>
                </AlertDialogPortal>
              )}
            </AlertDialog>

            <span className="text-xs font-semibold text-muted-foreground">
              {sessionStatus}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
