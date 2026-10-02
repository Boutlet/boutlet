import { useBlockNoteEditor } from '@boutlet/blocknote-react';
import { ChevronDownIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from 'tailwind-variants';

import {
  Menu,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import { ToolbarButton } from '~/components/ui/primitives/toolbar';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '~/components/ui/primitives/tooltip';

import type { PostEditorSchema } from '../schema/post-editor-schema';

export function useBoutletEditor() {
  return useBlockNoteEditor<
    PostEditorSchema['blockSchema'],
    PostEditorSchema['inlineContentSchema'],
    PostEditorSchema['styleSchema']
  >();
}

export function EditorAction({
  label,
  active,
  disabled,
  onClick,
  size,
  className,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <ToolbarButton
            type="button"
            aria-label={label}
            aria-pressed={active}
            disabled={disabled}
            appearance={active ? 'soft' : 'ghost'}
            tone={active ? 'brand' : 'neutral'}
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClick}
            size={size}
            className={cn('shrink-0', className)}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function EditorMenu({
  label,
  trigger,
  children,
  onOpenChange,
}: {
  label: string;
  trigger: ReactNode;
  children: ReactNode;
  onOpenChange?: (open: boolean) => void;
}) {
  const editor = useBoutletEditor();
  return (
    <Menu modal={false} onOpenChange={onOpenChange}>
      <MenuTrigger
        render={<ToolbarButton type="button" aria-label={label} />}
        className="shrink-0 gap-1"
      >
        {trigger}
        <ChevronDownIcon className="size-3" />
      </MenuTrigger>
      <MenuPortal>
        <MenuPositioner sideOffset={6} className="z-100">
          <MenuPopup
            finalFocus={() => {
              editor.focus();
              return false;
            }}
            className="max-h-80 min-w-40 overflow-y-auto"
          >
            {children}
          </MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </Menu>
  );
}

/** Only editor-safe URL protocols are allowed, including pasted bare hostnames. */
export function normalizeEditorLink(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const candidate = /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)
      ? url.href
      : null;
  } catch {
    return null;
  }
}
