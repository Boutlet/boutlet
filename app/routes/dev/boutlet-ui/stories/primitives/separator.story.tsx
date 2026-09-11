import { Separator } from '~/components/ui/primitives/separator';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

export function SeparatorStory() {
  return (
    <StorySection
      title="Orientations"
      description="Horizontal is the default. Vertical separators stretch in a flex or grid cross-axis."
    >
      <PreviewCanvas>
        <div className="mx-auto grid w-full max-w-xl gap-10">
          <div>
            <p className="text-sm font-semibold text-foreground">Account</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Manage profile and security preferences.
            </p>
            <Separator className="my-4" />
            <p className="text-sm font-semibold text-foreground">Notifications</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Choose which product updates you receive.
            </p>
          </div>

          <div className="flex h-5 items-center justify-center gap-4 text-sm font-medium">
            <span>Overview</span>
            <Separator orientation="vertical" />
            <span>Activity</span>
            <Separator orientation="vertical" />
            <span>Settings</span>
          </div>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
