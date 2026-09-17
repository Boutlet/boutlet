import { SideMenuExtension, SuggestionMenu } from '@boutlet/blocknote-core/extensions';
import { useExtension, useExtensionState } from '@boutlet/blocknote-react';
import { GripVerticalIcon, PlusIcon, Trash2Icon } from 'lucide-react';

import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import { Toolbar, ToolbarButton } from '~/components/ui/primitives/toolbar';

import { EditorAction, useBoutletEditor } from './editor-controls';

export function EditorSideMenu() {
  const editor = useBoutletEditor();
  const sideMenu = useExtension(SideMenuExtension);
  const suggestionMenu = useExtension(SuggestionMenu);
  const block = useExtensionState(SideMenuExtension, {
    selector: (state) => state?.block,
  });
  if (!block) return null;
  return (
    <Toolbar
      appearance="plain"
      size="sm"
      aria-label="블록 작업"
      className="gap-0 py-[0.35rem]"
    >
      <EditorAction
        label="블록 추가"
        size="sm"
        onClick={() => {
          const empty = Array.isArray(block.content) && block.content.length === 0;
          const target = empty
            ? block
            : editor.insertBlocks([{ type: 'paragraph' }], block, 'after')[0];
          editor.setTextCursorPosition(target);
          editor.focus();
          suggestionMenu.openSuggestionMenu('/');
        }}
        className="size-6 min-w-6 rounded-sm px-0"
      >
        <PlusIcon className="size-4" />
      </EditorAction>
      <Menu
        modal={false}
        onOpenChange={(open) => (open ? sideMenu.freezeMenu() : sideMenu.unfreezeMenu())}
      >
        <MenuTrigger
          appearance="unstyled"
          render={
            <ToolbarButton
              type="button"
              appearance="ghost"
              size="sm"
              aria-label="블록 이동 및 메뉴"
              draggable
              onDragStart={(event) => sideMenu.blockDragStart(event, block)}
              onDragEnd={sideMenu.blockDragEnd}
              className="size-6 min-w-6 cursor-grab rounded-sm px-0"
            />
          }
        >
          <GripVerticalIcon className="size-4" />
        </MenuTrigger>
        <MenuPortal>
          <MenuPositioner side="bottom" sideOffset={6} className="z-100">
            <MenuPopup
              finalFocus={() => {
                editor.focus();
                return false;
              }}
            >
              <MenuItem
                tone="danger"
                onClick={() => {
                  editor.removeBlocks([block]);
                  editor.focus();
                }}
              >
                <Trash2Icon />
                블록 삭제
              </MenuItem>
            </MenuPopup>
          </MenuPositioner>
        </MenuPortal>
      </Menu>
    </Toolbar>
  );
}
