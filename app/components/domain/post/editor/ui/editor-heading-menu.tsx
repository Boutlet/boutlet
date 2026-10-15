import {
  ChevronDownIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  Heading4Icon,
  Heading5Icon,
  Heading6Icon,
  HeadingIcon,
} from 'lucide-react';

import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import { useUiTranslation } from '~/lib/i18n';

import type { PostEditorInstance } from '../schema/post-editor-schema';

const headings = [
  { level: 1, icon: Heading1Icon },
  { level: 2, icon: Heading2Icon },
  { level: 3, icon: Heading3Icon },
  { level: 4, icon: Heading4Icon },
  { level: 5, icon: Heading5Icon },
  { level: 6, icon: Heading6Icon },
] as const;

export function EditorHeadingMenu({
  editor,
  disabled,
}: {
  editor: PostEditorInstance;
  disabled?: boolean;
}) {
  const ui = useUiTranslation();
  const insertHeading = (level: (typeof headings)[number]['level']) => {
    if (disabled) return;
    const cursor = editor.getTextCursorPosition().block;
    const containsCursor = (block: PostEditorInstance['document'][number]): boolean =>
      block.id === cursor.id || block.children.some(containsCursor);
    // Headings are top-level content in the Server contract, even from a nested list.
    const anchor = editor.document.find(containsCursor) ?? cursor;
    const heading = { type: 'heading' as const, props: { level } };
    const target =
      anchor.type === 'paragraph' && !anchor.content.length && !anchor.children.length
        ? editor.updateBlock(anchor, heading)
        : editor.insertBlocks([heading], anchor, 'after')[0];
    editor.setTextCursorPosition(target, 'start');
    editor.focus();
  };

  return (
    <Menu modal={false}>
      <MenuTrigger
        appearance="unstyled"
        disabled={disabled}
        aria-label={ui('editor.insertHeading_88c16')}
        render={<Button appearance="ghost" tone="neutral" size="sm" />}
      >
        <HeadingIcon className="size-4" />
        {ui('editor.heading_078b3')}
        <ChevronDownIcon className="size-3" />
      </MenuTrigger>
      <MenuPortal className="z-100">
        <MenuPositioner align="start" sideOffset={6}>
          <MenuPopup
            finalFocus={() => {
              editor.focus();
              return false;
            }}
          >
            {headings.map(({ level, icon: Icon }) => (
              <MenuItem key={level} onClick={() => insertHeading(level)}>
                <Icon />
                {ui('editor.heading_078b3')} {level}
                <span className="ml-auto text-xs text-muted-foreground">H{level}</span>
              </MenuItem>
            ))}
          </MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </Menu>
  );
}
