import { UserRoundIcon } from 'lucide-react';
import { useState } from 'react';

import {
  Avatar,
  AvatarBlurhash,
  type AvatarProps,
  type ImageLoadingStatus,
} from '~/components/ui/primitives/avatar';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type AvatarSize = NonNullable<AvatarProps['size']>;

const sizeOptions = [
  { label: '2X Small', value: '2xs' },
  { label: 'X Small', value: 'xs' },
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
  { label: 'X Large', value: 'xl' },
  { label: '2X Large', value: '2xl' },
] as const satisfies readonly { label: string; value: AvatarSize }[];

export function AvatarStory() {
  const [size, setSize] = useState<AvatarSize>('md');
  const [loadingStatus, setLoadingStatus] = useState<ImageLoadingStatus>('idle');

  return (
    <>
      <StorySection
        title="Image loading"
        description="Base UI owns the loading lifecycle and replaces the fallback only after the image has loaded."
      >
        <StoryControls>
          <StorySelectControl<AvatarSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto flex w-fit flex-col items-center gap-3">
            <Avatar
              size={size}
              src="/boutlet.png"
              alt="Boutlet application icon"
              width={64}
              height={64}
              delay={150}
              fallback="B"
              onLoadingStatusChange={setLoadingStatus}
            />
            <span className="rounded-full bg-neutral-soft px-2.5 py-1 text-[11px] font-semibold text-neutral-text">
              {loadingStatus}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Fallback content"
        description="Fallbacks can contain initials, an icon, or Boutlet's optional BlurHash placeholder."
      >
        <PreviewCanvas>
          <div className="mx-auto flex flex-wrap items-center justify-center gap-5">
            <Avatar size="lg" fallback="SJ" />

            <Avatar
              size="lg"
              role="img"
              aria-label="Profile image unavailable"
              src="/__bui/missing-avatar.png"
              alt=""
              fallback={<UserRoundIcon aria-hidden="true" className="size-5" />}
            />

            <Avatar
              size="lg"
              role="img"
              aria-label="BlurHash profile placeholder"
              src="/__bui/missing-blurhash-avatar.png"
              alt=""
              fallback={<AvatarBlurhash hash="LKO2?U%2Tw=w]~RBVZRi};RPxuwH" />}
            />
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Size scale"
        description="The seven-step scale matches the established Boutlet avatar density from compact lists to profile headers."
      >
        <PreviewCanvas>
          <div className="mx-auto flex flex-wrap items-end justify-center gap-3">
            {sizeOptions.map((option) => (
              <Avatar key={option.value} size={option.value} fallback="BU" />
            ))}
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
