import { useId } from 'react';

import { Icon, type IconProps } from './icon';

type CurationIconProps = IconProps & {
  variant?: 'support' | 'revenue';
};

/** Open double-up mark shared by recommendation and revenue-sharing curation. */
export function CurationIcon({ variant = 'support', ...props }: CurationIconProps) {
  const maskId = useId();
  const revenue = variant === 'revenue';

  return (
    <Icon {...props}>
      {revenue && (
        <defs>
          {/* Clear space around the coin without painting over the current surface. */}
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="white" stroke="none" />
            <circle cx="19" cy="5" r="4.7" fill="black" stroke="none" />
          </mask>
        </defs>
      )}
      <path
        d="m5.5 11 6.5-6 6.5 6m-13 7 6.5-6 6.5 6"
        mask={revenue ? `url(#${maskId})` : undefined}
      />
      {revenue && (
        <>
          <circle cx="19" cy="5" r="3.35" />
          <path d="M19 3.5v3" />
        </>
      )}
    </Icon>
  );
}
