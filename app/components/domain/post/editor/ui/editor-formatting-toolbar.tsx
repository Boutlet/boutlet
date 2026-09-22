import { useEditorState } from '@boutlet/blocknote-react';
import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  CodeIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  HighlighterIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  ListOrderedIcon,
  PaletteIcon,
  PilcrowIcon,
  QuoteIcon,
  StrikethroughIcon,
  UnderlineIcon,
} from 'lucide-react';
import { useState } from 'react';

import {
  getContentBackgroundColor,
  getContentTextColor,
} from '~/components/domain/post/renderer/utils/post-content-colors';
import {
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
} from '~/components/ui/primitives/menu';
import { Toolbar, ToolbarSeparator } from '~/components/ui/primitives/toolbar';
import { useUiTranslation } from '~/lib/i18n';

import { EditorAction, EditorMenu, useBoutletEditor } from './editor-controls';
import { EditorLinkForm } from './editor-link-form';

const textStyles = [
  { key: 'bold', label: 'editor.bold_27b44', icon: BoldIcon },
  { key: 'italic', label: 'editor.italic_0966c', icon: ItalicIcon },
  { key: 'underline', label: 'editor.underline_e82d0', icon: UnderlineIcon },
  { key: 'strike', label: 'editor.strikethrough_f23dc', icon: StrikethroughIcon },
  { key: 'code', label: 'editor.inlineCode_239bb', icon: CodeIcon },
] as const;
const blockTypes = [
  { type: 'paragraph', label: 'editor.paragraph_c67b8', icon: PilcrowIcon },
  { type: 'heading', label: 'editor.heading1_07dcf', icon: Heading1Icon, level: 1 },
  { type: 'heading', label: 'editor.heading2_52fe0', icon: Heading2Icon, level: 2 },
  { type: 'heading', label: 'editor.heading3_e83e0', icon: Heading3Icon, level: 3 },
  { type: 'bulletListItem', label: 'editor.bulletedList_fb5ea', icon: ListIcon },
  { type: 'numberedListItem', label: 'editor.numberedList_7ec2f', icon: ListOrderedIcon },
  { type: 'quote', label: 'editor.quote_828f0', icon: QuoteIcon },
] as const;
const colors = [
  ['default', 'editor.default_7f1d8'],
  ['gray', 'editor.gray_5b59c'],
  ['brown', 'editor.brown_548b4'],
  ['red', 'editor.red_013ec'],
  ['orange', 'editor.orange_adde1'],
  ['yellow', 'editor.yellow_4e982'],
  ['green', 'editor.green_0f491'],
  ['blue', 'editor.blue_5ed07'],
  ['purple', 'editor.purple_47576'],
  ['pink', 'editor.pink_b95dc'],
];
const alignments = [
  { value: 'left', label: 'editor.alignLeft_e2931', icon: AlignLeftIcon },
  { value: 'center', label: 'editor.alignCenter_83b1d', icon: AlignCenterIcon },
  { value: 'right', label: 'editor.alignRight_a5892', icon: AlignRightIcon },
  { value: 'justify', label: 'editor.justify_57d57', icon: AlignJustifyIcon },
] as const;

export function EditorFormattingToolbar() {
  const ui = useUiTranslation();
  const editor = useBoutletEditor();
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      styles: editor.getActiveStyles(),
      blocks: editor.getSelection()?.blocks ?? [editor.getTextCursorPosition().block],
    }),
  });
  const [link, setLink] = useState<{ url: string; text: string; position: number }>();
  const firstBlock = state.blocks[0];
  const isInline = state.blocks.some(
    (block) => editor.schema.blockSchema[block.type]?.content === 'inline',
  );
  const apply = (fn: () => void) => {
    editor.focus();
    fn();
  };
  const currentType = blockTypes.find(
    (item) =>
      item.type === firstBlock?.type &&
      (!('level' in item) ||
        item.level ===
          ('level' in firstBlock.props ? firstBlock.props.level : undefined)),
  );

  if (link) return <EditorLinkForm {...link} onClose={() => setLink(undefined)} />;

  return (
    <Toolbar
      aria-label={ui('editor.textFormatting_10d72')}
      size="sm"
      className="max-w-[calc(100vw-1rem)] flex-wrap shadow-lg"
    >
      {isInline && (
        <EditorMenu
          label={ui('editor.blockType_0639b')}
          trigger={ui(currentType?.label ?? 'editor.paragraph_c67b8')}
        >
          {blockTypes
            .filter((item) => editor.schema.blockSchema[item.type])
            .map((item) => {
              const { type, label, icon: Icon } = item;
              const level = 'level' in item ? item.level : undefined;
              return (
                <MenuItem
                  key={ui(label)}
                  onClick={() =>
                    apply(() => {
                      for (const block of state.blocks) {
                        if (editor.schema.blockSchema[block.type]?.content === 'inline')
                          editor.updateBlock(
                            block,
                            type === 'heading'
                              ? { type, props: { level: level ?? 1 } }
                              : { type },
                          );
                      }
                    })
                  }
                >
                  <Icon />
                  {ui(label)}
                </MenuItem>
              );
            })}
        </EditorMenu>
      )}
      {isInline && <ToolbarSeparator />}
      {isInline &&
        textStyles
          .filter(({ key }) => key in editor.schema.styleSchema)
          .map(({ key, label, icon: Icon }) => (
            <EditorAction
              key={key}
              label={ui(label)}
              active={!!state.styles[key]}
              onClick={() => apply(() => editor.toggleStyles({ [key]: true }))}
            >
              <Icon className="size-4" />
            </EditorAction>
          ))}
      {isInline && (
        <EditorMenu
          label={ui('editor.textAndBackgroundColors_8d0a0')}
          trigger={<PaletteIcon className="size-4" />}
        >
          {(['textColor', 'backgroundColor'] as const)
            .filter((style) => style in editor.schema.styleSchema)
            .map((style, i) => (
              <MenuGroup key={style}>
                {i > 0 && <MenuSeparator />}
                <MenuGroupLabel>
                  {style === 'textColor'
                    ? ui('editor.textColor_b2adc')
                    : ui('editor.backgroundColor_adef7')}
                </MenuGroupLabel>
                {colors.map(([color, label]) => (
                  <MenuItem
                    key={color}
                    onClick={() =>
                      apply(() =>
                        color === 'default'
                          ? editor.removeStyles({
                              [style]: state.styles[style] || 'default',
                            })
                          : editor.addStyles({ [style]: color }),
                      )
                    }
                  >
                    <span
                      className={`flex size-5 items-center justify-center rounded ${style === 'textColor' ? getContentTextColor(color) : getContentBackgroundColor(color)}`}
                    >
                      {style === 'textColor' ? (
                        'A'
                      ) : (
                        <HighlighterIcon className="size-3.5" />
                      )}
                    </span>
                    {ui(label)}
                  </MenuItem>
                ))}
              </MenuGroup>
            ))}
        </EditorMenu>
      )}
      {state.blocks.some(
        (block) => 'textAlignment' in editor.schema.blockSchema[block.type].propSchema,
      ) && (
        <EditorMenu
          label={ui('editor.textAlignment_de2b9')}
          trigger={<AlignLeftIcon className="size-4" />}
        >
          {alignments.map(({ value, label, icon: Icon }) => (
            <MenuItem
              key={value}
              onClick={() =>
                apply(() => {
                  for (const block of state.blocks) {
                    if (
                      'textAlignment' in editor.schema.blockSchema[block.type].propSchema
                    )
                      editor.updateBlock(block, { props: { textAlignment: value } });
                  }
                })
              }
            >
              <Icon />
              {ui(label)}
            </MenuItem>
          ))}
        </EditorMenu>
      )}
      {isInline && 'link' in editor.schema.inlineContentSchema && (
        <EditorAction
          label={ui('editor.addLink_c31f2')}
          onClick={() =>
            setLink({
              url: editor.getSelectedLinkUrl() ?? '',
              text: editor.getSelectedText(),
              position: editor.prosemirrorState.selection.from,
            })
          }
        >
          <LinkIcon className="size-4" />
        </EditorAction>
      )}
      {!isInline && (
        <span className="px-2 text-xs text-muted-foreground">
          {ui('editor.blockSelected_a78e1')}
        </span>
      )}
    </Toolbar>
  );
}
