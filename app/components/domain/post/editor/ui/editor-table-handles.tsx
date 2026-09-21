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
import { useUiTranslation } from '~/lib/i18n';

import { useBoutletEditor } from './editor-controls';

export function EditorTableHandle({ orientation, hideOtherElements }: TableHandleProps) {
  const ui = useUiTranslation();
  const editor = useBoutletEditor();
  const handles = useExtension(TableHandlesExtension);
  const state = useExtensionState(TableHandlesExtension);
  const index = orientation === 'row' ? state?.rowIndex : state?.colIndex;
  if (index === undefined) return null;
  const label =
    orientation === 'row' ? ui('editor.row_91c4a') : ui('editor.column_cfc1e');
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
            aria-label={ui('editor.editValue_3f7a5', { p0: label })}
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
              {orientation === 'row'
                ? ui('editor.addRowAbove_faa02')
                : ui('editor.addColumnToTheLeft_84920')}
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
              {orientation === 'row'
                ? ui('editor.addRowBelow_9ba79')
                : ui('editor.addColumnToTheRight_08477')}
            </MenuItem>
            <MenuItem
              tone="danger"
              onClick={() => handles.removeRowOrColumn(index, orientation)}
            >
              <Trash2Icon />
              {label} {ui('editor.delete_fc81e')}
            </MenuItem>
          </MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </Menu>
  );
}

export function EditorTableExtendButton({ orientation }: ExtendButtonProps) {
  const ui = useUiTranslation();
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
      aria-label={rows ? ui('editor.addRow_bd701') : ui('editor.addColumn_4e790')}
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
