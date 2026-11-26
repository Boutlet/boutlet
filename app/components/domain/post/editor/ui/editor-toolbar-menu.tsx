import { ChevronDownIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuPopup,
  type MenuPopupProps,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';

export function EditorToolbarMenu({
  label,
  accessibleLabel,
  icon,
  disabled,
  finalFocus,
  children,
}: {
  label: string;
  accessibleLabel?: string;
  icon: ReactNode;
  disabled?: boolean;
  finalFocus?: MenuPopupProps['finalFocus'];
  children: ReactNode;
}) {
  return (
    <Menu modal={false}>
      <MenuTrigger
        appearance="unstyled"
        disabled={disabled}
        aria-label={accessibleLabel}
        render={<Button appearance="ghost" tone="neutral" size="sm" />}
      >
        {icon}
        {label}
        <ChevronDownIcon aria-hidden="true" className="size-3" />
      </MenuTrigger>
      <MenuPortal className="z-100">
        <MenuPositioner align="start" sideOffset={6}>
          <MenuPopup finalFocus={finalFocus}>{children}</MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </Menu>
  );
}
