import { useState } from 'react';

import {
  Collapsible,
  type CollapsibleChangeEventReason,
  CollapsibleContent,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '~/components/ui/primitives/collapsible';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

export function CollapsibleStory() {
  const [open, setOpen] = useState(true);
  const [reason, setReason] = useState<CollapsibleChangeEventReason>('none');

  return (
    <>
      <StorySection
        title="Controlled disclosure"
        description="The root owns one open state and reports why it changed without hiding Base UI's event details."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-lg gap-3">
            <Collapsible
              open={open}
              onOpenChange={(nextOpen, eventDetails) => {
                setOpen(nextOpen);
                setReason(eventDetails.reason);
              }}
            >
              <CollapsibleTrigger>
                Why did my portfolio risk score change?
              </CollapsibleTrigger>
              <CollapsiblePanel>
                <CollapsibleContent>
                  Bitcoin volatility increased during the last 24 hours, while the
                  portfolio allocation became more concentrated in a single asset.
                </CollapsibleContent>
              </CollapsiblePanel>
            </Collapsible>

            <div className="flex items-center justify-between px-1 text-xs">
              <span className="text-muted-foreground">Current state</span>
              <span className="font-semibold text-foreground">
                {open ? 'open' : 'closed'} · {reason}
              </span>
            </div>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Persistent and disabled states"
        description="Panel mounting behavior and the disabled state remain controlled by the underlying Base UI props."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-lg gap-4">
            <Collapsible defaultOpen>
              <CollapsibleTrigger>
                Keep account recovery details available
              </CollapsibleTrigger>
              <CollapsiblePanel keepMounted>
                <CollapsibleContent>
                  <code className="font-mono text-xs text-foreground">keepMounted</code>{' '}
                  keeps the panel in the DOM while Base UI still manages its hidden and
                  transition states.
                </CollapsibleContent>
              </CollapsiblePanel>
            </Collapsible>

            <Collapsible disabled>
              <CollapsibleTrigger>Unavailable disclosure</CollapsibleTrigger>
              <CollapsiblePanel>
                <CollapsibleContent>This content cannot be opened.</CollapsibleContent>
              </CollapsiblePanel>
            </Collapsible>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
