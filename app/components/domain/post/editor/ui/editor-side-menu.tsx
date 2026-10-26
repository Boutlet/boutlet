import { SideMenuExtension, SuggestionMenu } from '@boutlet/blocknote-core/extensions';
import { useExtension, useExtensionState } from '@boutlet/blocknote-react';
import {
  GripVerticalIcon,
  ImagesIcon,
  LayoutListIcon,
  PlusIcon,
  SettingsIcon,
  Trash2Icon,
} from 'lucide-react';
import { useId, useRef, useState } from 'react';

import { LockIcon } from '~/components/icons/lock-icon';
import {
  createMenuHandle,
  Menu,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import { toast } from '~/components/ui/primitives/toast';
import { Toolbar, ToolbarButton } from '~/components/ui/primitives/toolbar';
import { useUiTranslation } from '~/lib/i18n';

import { usePostEditorMediaContext } from '../media/post-editor-media-context';
import { usePaywallEditorContext } from '../paywall/paywall-context';
import { usePaywallCopy } from '../paywall/paywall-copy';
import { EditorAction, useBoutletEditor } from './editor-controls';

export function EditorSideMenu() {
  const ui = useUiTranslation();
  const editor = useBoutletEditor();
  const media = usePostEditorMediaContext();
  const paywall = usePaywallEditorContext();
  const paidCopy = usePaywallCopy();
  const sideMenu = useExtension(SideMenuExtension);
  const suggestionMenu = useExtension(SuggestionMenu);
  const [menuHandle] = useState(createMenuHandle);
  const triggerId = useId();
  // Retain this through dragend to ignore a trailing click from the same gesture.
  const dragged = useRef(false);
  const [hidePopup, setHidePopup] = useState(false);
  const block = useExtensionState(SideMenuExtension, {
    selector: (state) => state?.block,
  });
  const changeImageLayout = (action: () => void) => {
    try {
      action();
    } catch (cause) {
      toast.add({
        title: cause instanceof Error ? cause.message : ui('editor.finishPhotoUploads'),
        tone: 'danger',
        appearance: 'soft',
        timeout: 5000,
      });
    }
  };
  if (!block) return null;
  return (
    <Toolbar
      appearance="plain"
      size="sm"
      aria-label={ui('editor.blockActions_5991e')}
      className="gap-0 py-[0.35rem]"
    >
      <EditorAction
        label={ui('editor.addBlock_a1a3e')}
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
        handle={menuHandle}
        modal={false}
        onOpenChange={(open, details) => {
          // Base UI normally opens on mousedown, before native dragging can start.
          if (
            (details.reason === 'trigger-press' &&
              (details.event.type === 'mousedown' ||
                details.event.type === 'pointerdown')) ||
            (open && dragged.current)
          ) {
            details.cancel();
            return;
          }
          if (open) sideMenu.freezeMenu();
          else if (!dragged.current) sideMenu.unfreezeMenu();
        }}
      >
        <MenuTrigger
          id={triggerId}
          appearance="unstyled"
          onPointerDown={() => {
            dragged.current = false;
            setHidePopup(false);
          }}
          onKeyDown={() => {
            dragged.current = false;
            setHidePopup(false);
          }}
          onClick={(event) => {
            event.preventBaseUIHandler();
            if (dragged.current) return;
            if (menuHandle.isOpen) menuHandle.close();
            else menuHandle.open(triggerId);
          }}
          render={
            <ToolbarButton
              type="button"
              appearance="ghost"
              size="sm"
              aria-label={ui('editor.moveBlockOrOpenMenu_d7c3d')}
              draggable
              onDragStart={(event) => {
                dragged.current = true;
                setHidePopup(true);
                menuHandle.close();
                sideMenu.blockDragStart(event, block);
              }}
              onDragEnd={() => {
                sideMenu.blockDragEnd();
                sideMenu.unfreezeMenu();
              }}
              className="size-6 min-w-6 cursor-grab rounded-sm px-0"
            />
          }
        >
          <GripVerticalIcon className="size-4" />
        </MenuTrigger>
        <MenuPortal className="z-100">
          <MenuPositioner side="bottom" sideOffset={6}>
            <MenuPopup
              // Hide immediately if a previously opened menu is still animating out.
              className={hidePopup ? 'hidden' : undefined}
              finalFocus={() => {
                if (!dragged.current) editor.focus();
                return false;
              }}
            >
              {block.type === 'image' && (
                <MenuItem
                  onClick={() =>
                    changeImageLayout(() => media.convertToCarousel(block.id))
                  }
                >
                  <ImagesIcon />
                  {ui('editor.showAsSlider')}
                </MenuItem>
              )}
              {block.type === 'imageCarousel' && (
                <MenuItem
                  onClick={() => changeImageLayout(() => media.separateImages(block.id))}
                >
                  <LayoutListIcon />
                  {ui('editor.showAsSeparateImages')}
                </MenuItem>
              )}
              {paywall?.enabled &&
                !paywall.disabled &&
                (block.type === 'paywall' ? (
                  <MenuItem onClick={() => paywall.edit(block.id)}>
                    <SettingsIcon />
                    {paidCopy.settings}
                  </MenuItem>
                ) : !paywall.published &&
                  editor.document.some((root) => root.id === block.id) ? (
                  <MenuItem onClick={() => paywall.create?.([block.id])}>
                    <LockIcon />
                    {paidCopy.wrap}
                  </MenuItem>
                ) : null)}
              {block.type !== 'paywall' && (
                <MenuItem
                  tone="danger"
                  onClick={() => {
                    editor.removeBlocks([block]);
                    editor.focus();
                  }}
                >
                  <Trash2Icon />
                  {ui('editor.deleteBlock_20be4')}
                </MenuItem>
              )}
            </MenuPopup>
          </MenuPositioner>
        </MenuPortal>
      </Menu>
    </Toolbar>
  );
}
