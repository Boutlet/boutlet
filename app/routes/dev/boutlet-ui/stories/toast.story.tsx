import { BellIcon, CheckIcon, CopyIcon, RefreshCwIcon } from 'lucide-react';
import { useRef, useState } from 'react';

import { Button } from '~/components-v2/ui/primitives/button';
import {
  createToastManager,
  ToastProvider,
  type ToastRootProps,
  useToast,
} from '~/components-v2/ui/primitives/toast';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../components/component-preview';
import { StorySelectControl } from '../components/story-select-control';

type ToastAppearance = NonNullable<ToastRootProps['appearance']>;
type ToastSize = NonNullable<ToastRootProps['size']>;
type ToastTone = NonNullable<ToastRootProps['tone']>;

const stackedStoryManager = createToastManager();
const deduplicatedStoryManager = createToastManager();
const anchoredStoryManager = createToastManager();
const deduplicatedToastId = 'bui-deduplicated-save';

const appearanceOptions = [
  { label: 'Solid', value: 'solid' },
  { label: 'Soft', value: 'soft' },
  { label: 'Outline', value: 'outline' },
] as const satisfies readonly { label: string; value: ToastAppearance }[];

const toneOptions = [
  { label: 'Neutral', value: 'neutral' },
  { label: 'Brand', value: 'brand' },
  { label: 'Success', value: 'success' },
  { label: 'Warning', value: 'warning' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: ToastTone }[];

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: ToastSize }[];

type StackedToastControlsProps = {
  appearance: ToastAppearance;
  size: ToastSize;
  tone: ToastTone;
};

function StackedToastControls({ appearance, size, tone }: StackedToastControlsProps) {
  const toast = useToast();

  function addToast() {
    toast.add({
      title: 'Market alert created',
      description: 'BTC will notify you when it crosses the selected target.',
      appearance,
      tone,
      size,
      icon: <BellIcon aria-hidden="true" />,
      actionProps: {
        children: 'View',
        onClick: () => undefined,
      },
    });
  }

  function addUpdatingToast() {
    const id = toast.add({
      title: 'Refreshing portfolio',
      description: 'Fetching the latest balances and market prices.',
      appearance: 'outline',
      tone: 'neutral',
      size,
      icon: <RefreshCwIcon aria-hidden="true" className="animate-spin" />,
      timeout: 0,
    });

    window.setTimeout(() => {
      toast.update(id, {
        title: 'Portfolio refreshed',
        description: 'Balances and prices are now up to date.',
        appearance: 'soft',
        tone: 'brand',
        size,
        icon: <CheckIcon aria-hidden="true" />,
        timeout: 3500,
      });
    }, 1000);
  }

  function addSuccessToast() {
    toast.add({
      type: 'success',
      title: 'Order completed',
      description: 'The transaction was confirmed successfully.',
      appearance,
      size,
    });
  }

  return (
    <div className="mx-auto flex flex-wrap justify-center gap-2">
      <Button onClick={addToast}>Create toast</Button>
      <Button appearance="soft" tone="neutral" onClick={addSuccessToast}>
        Type success
      </Button>
      <Button appearance="outline" tone="neutral" onClick={addUpdatingToast}>
        Update lifecycle
      </Button>
    </div>
  );
}

function AnchoredToastControl() {
  const toast = useToast();
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <Button
      ref={buttonRef}
      appearance="outline"
      tone="neutral"
      onClick={() => {
        toast.add({
          title: 'Address copied',
          appearance: 'outline',
          tone: 'brand',
          size: 'sm',
          icon: <CopyIcon aria-hidden="true" />,
          timeout: 1800,
          positionerProps: {
            anchor: buttonRef.current,
            side: 'top',
            sideOffset: 10,
          },
        });
      }}
    >
      <CopyIcon aria-hidden="true" />
      Copy address
    </Button>
  );
}

function DeduplicatedToastControl() {
  const toast = useToast();
  const updateCountRef = useRef(0);

  function saveDraft() {
    updateCountRef.current += 1;
    toast.add({
      id: deduplicatedToastId,
      title: 'Draft saved',
      description: `The same toast has been upserted ${updateCountRef.current} time${updateCountRef.current === 1 ? '' : 's'}.`,
      appearance: 'soft',
      tone: 'brand',
    });
  }

  return <Button onClick={saveDraft}>Save same draft</Button>;
}

export function ToastStory() {
  const [appearance, setAppearance] = useState<ToastAppearance>('soft');
  const [tone, setTone] = useState<ToastTone>('neutral');
  const [size, setSize] = useState<ToastSize>('md');

  return (
    <>
      <StorySection
        title="Stacked notifications"
        description="Toasts share a provider, expand on hover or focus, support F6 navigation, and can be dismissed by button or swipe. Visual options are stored in typed BUI toast data."
      >
        <StoryControls>
          <StorySelectControl<ToastAppearance>
            label="Appearance"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<ToastTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<ToastSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <ToastProvider toastManager={stackedStoryManager} limit={4} timeout={5000}>
            <StackedToastControls appearance={appearance} tone={tone} size={size} />
          </ToastProvider>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Deduplicated toast"
        description="Adding the same id updates the existing toast in place, resets its timeout, and alternates pulse animation names from updateKey without remounting it."
      >
        <PreviewCanvas>
          <ToastProvider toastManager={deduplicatedStoryManager} limit={2} timeout={5000}>
            <div className="mx-auto w-fit">
              <DeduplicatedToastControl />
            </div>
          </ToastProvider>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Anchored feedback"
        description="A dedicated provider renders contextual toasts through Positioner and Arrow. Anchored and stacked notifications use separate managers as recommended by Base UI."
      >
        <PreviewCanvas>
          <ToastProvider toastManager={anchoredStoryManager} layout="anchored" limit={1}>
            <div className="mx-auto w-fit">
              <AnchoredToastControl />
            </div>
          </ToastProvider>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
