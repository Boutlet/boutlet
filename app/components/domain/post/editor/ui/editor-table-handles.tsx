import { TableHandlesExtension } from '@boutlet/blocknote-core/extensions';
import {
  type ExtendButtonProps,
  type TableHandleProps,
  useExtension,
  useExtensionState,
} from '@boutlet/blocknote-react';
import { GripVerticalIcon, PlusIcon, Trash2Icon } from 'lucide-react';

import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';

import { useBoutletEditor } from './editor-controls';

export function EditorTableHandle({ orientation, hideOtherElements }: TableHandleProps) {
  const editor = useBoutletEditor();
  const handles = useExtension(TableHandlesExtension);
  const state = useExtensionState(TableHandlesExtension);
  const index = orientation === 'row' ? state?.rowIndex : state?.colIndex;
  if (index === undefined) return null;
  const label = orientation === 'row' ? '행' : '열';
  return (
    <Menu
      modal={false}
      onOpenChange={(open) => {
        hideOtherElements(open);
        if (open) handles.freezeHandles();
        else handles.unfreezeHandles();
      }}
    >
      <MenuTrigger
        render={
          <Button
            appearance="soft"
            tone="neutral"
            size="xs"
            iconOnly
            aria-label={`${label} 편집`}
          />
        }
      >
        <GripVerticalIcon className={orientation === 'column' ? 'rotate-90' : ''} />
      </MenuTrigger>
      <MenuPortal>
        <MenuPositioner side="right" sideOffset={6} className="z-[100]">
          <MenuPopup
            finalFocus={() => {
              editor.focus();
              return false;
            }}
          >
            <MenuItem
              onClick={() =>
                handles.addRowOrColumn(
                  index,
                  orientation === 'row'
                    ? { orientation, side: 'above' }
                    : { orientation, side: 'left' },
                )
              }
            >
              <PlusIcon />
              {orientation === 'row' ? '위에 행 추가' : '왼쪽에 열 추가'}
            </MenuItem>
            <MenuItem
              onClick={() =>
                handles.addRowOrColumn(
                  index,
                  orientation === 'row'
                    ? { orientation, side: 'below' }
                    : { orientation, side: 'right' },
                )
              }
            >
              <PlusIcon />
              {orientation === 'row' ? '아래에 행 추가' : '오른쪽에 열 추가'}
            </MenuItem>
            <MenuItem
              tone="danger"
              onClick={() => handles.removeRowOrColumn(index, orientation)}
            >
              <Trash2Icon />
              {label} 삭제
            </MenuItem>
          </MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </Menu>
  );
}

export function EditorTableExtendButton({ orientation }: ExtendButtonProps) {
  const editor = useBoutletEditor();
  const handles = useExtension(TableHandlesExtension);
  const state = useExtensionState(TableHandlesExtension);
  if (!state) return null;
  const rows = orientation === 'addOrRemoveRows';
  const count = rows
    ? state.block.content.rows.length
    : state.block.content.rows[0]?.cells.length;
  return (
    <Button
      appearance="soft"
      tone="neutral"
      size="xs"
      iconOnly={!rows}
      className={rows ? 'h-5 w-full rounded-sm' : 'h-full w-5 rounded-sm'}
      aria-label={rows ? '행 추가' : '열 추가'}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        if (!count) return;
        handles.addRowOrColumn(
          count - 1,
          rows
            ? { orientation: 'row', side: 'below' }
            : { orientation: 'column', side: 'right' },
        );
        editor.focus();
      }}
    >
      <PlusIcon className="size-3" />
    </Button>
  );
}

// Cell merging is omitted until the persisted post schema can preserve it.
export function EditorTableCellHandle() {
  return null;
}
