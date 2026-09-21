import type { ReactionKind } from '@prisma/client';
import { CheckIcon } from 'lucide-react';
import { useRef, useState } from 'react';

import { Toggle } from '~/components/ui/primitives/toggle';
import {
  Tooltip,
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipTrigger,
} from '~/components/ui/primitives/tooltip';
import { useUiTranslation } from '~/lib/i18n';
import { REACTION_KINDS, REACTION_META } from '~/lib/posts/reactions/reaction-meta';

export function ReactionPicker({
  selected,
  onToggle,
}: {
  selected: readonly ReactionKind[];
  onToggle: (kind: ReactionKind) => void;
}) {
  const ui = useUiTranslation();
  const [focusIndex, setFocusIndex] = useState(0);
  const buttons = useRef<(HTMLElement | null)[]>([]);
  return (
    <div
      role="group"
      aria-label={ui('posts.selectAllReactions_809d8')}
      className="grid grid-cols-4 gap-1.5"
    >
      {REACTION_KINDS.map((kind, index) => {
        const { emoji, label: labelKey } = REACTION_META[kind];
        const label = ui(labelKey);
        const pressed = selected.includes(kind);
        return (
          <Tooltip key={kind}>
            <TooltipTrigger
              render={
                <Toggle
                  ref={(element) => {
                    buttons.current[index] = element;
                  }}
                  appearance="ghost"
                  tone="brand"
                  pressed={pressed}
                  onPressedChange={() => onToggle(kind)}
                  aria-label={label}
                  tabIndex={focusIndex === index ? 0 : -1}
                  onFocus={() => setFocusIndex(index)}
                  onKeyDown={(event) => {
                    let next = index;
                    if (event.key === 'ArrowRight') next = (index + 1) % 16;
                    else if (event.key === 'ArrowLeft') next = (index + 15) % 16;
                    else if (event.key === 'ArrowDown') next = (index + 4) % 16;
                    else if (event.key === 'ArrowUp') next = (index + 12) % 16;
                    else if (event.key === 'Home') next = 0;
                    else if (event.key === 'End') next = 15;
                    else return;
                    event.preventDefault();
                    buttons.current[next]?.focus({ preventScroll: true });
                  }}
                  className="h-10 w-full min-w-0 rounded-lg p-0 data-pressed:border-brand-border"
                >
                  <span aria-hidden="true" className="text-[21px] leading-none">
                    {emoji}
                  </span>
                  {pressed && (
                    <CheckIcon
                      aria-hidden="true"
                      className="absolute right-0.75 bottom-0.75 size-2! text-brand-text"
                    />
                  )}
                </Toggle>
              }
            />
            <TooltipPortal>
              <TooltipPositioner side="top" sideOffset={5} className="z-80">
                <TooltipPopup size="sm">{label}</TooltipPopup>
              </TooltipPositioner>
            </TooltipPortal>
          </Tooltip>
        );
      })}
    </div>
  );
}
