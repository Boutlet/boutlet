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

import { EditorAction, EditorMenu, useBoutletEditor } from './editor-controls';
import { EditorLinkForm } from './editor-link-form';

const textStyles = [
  { key: 'bold', label: '굵게', icon: BoldIcon },
  { key: 'italic', label: '기울임', icon: ItalicIcon },
  { key: 'underline', label: '밑줄', icon: UnderlineIcon },
  { key: 'strike', label: '취소선', icon: StrikethroughIcon },
  { key: 'code', label: '인라인 코드', icon: CodeIcon },
] as const;
const blockTypes = [
  { type: 'paragraph', label: '본문', icon: PilcrowIcon },
  { type: 'heading', label: '제목 1', icon: Heading1Icon, level: 1 },
  { type: 'heading', label: '제목 2', icon: Heading2Icon, level: 2 },
  { type: 'heading', label: '제목 3', icon: Heading3Icon, level: 3 },
  { type: 'bulletListItem', label: '글머리 기호', icon: ListIcon },
  { type: 'numberedListItem', label: '번호 목록', icon: ListOrderedIcon },
  { type: 'quote', label: '인용', icon: QuoteIcon },
] as const;
const colors = [
  ['default', '기본'],
  ['gray', '회색'],
  ['brown', '갈색'],
  ['red', '빨강'],
  ['orange', '주황'],
  ['yellow', '노랑'],
  ['green', '초록'],
  ['blue', '파랑'],
  ['purple', '보라'],
  ['pink', '분홍'],
];
const alignments = [
  { value: 'left', label: '왼쪽 정렬', icon: AlignLeftIcon },
  { value: 'center', label: '가운데 정렬', icon: AlignCenterIcon },
  { value: 'right', label: '오른쪽 정렬', icon: AlignRightIcon },
  { value: 'justify', label: '양쪽 정렬', icon: AlignJustifyIcon },
] as const;

export function EditorFormattingToolbar() {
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
      aria-label="텍스트 서식"
      size="sm"
      className="max-w-[calc(100vw-1rem)] flex-wrap shadow-lg"
    >
      {isInline && (
        <EditorMenu label="블록 종류" trigger={currentType?.label ?? '본문'}>
          {blockTypes
            .filter((item) => editor.schema.blockSchema[item.type])
            .map((item) => {
              const { type, label, icon: Icon } = item;
              const level = 'level' in item ? item.level : undefined;
              return (
                <MenuItem
                  key={label}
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
                  {label}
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
              label={label}
              active={!!state.styles[key]}
              onClick={() => apply(() => editor.toggleStyles({ [key]: true }))}
            >
              <Icon className="size-4" />
            </EditorAction>
          ))}
      {isInline && (
        <EditorMenu label="글자와 배경 색상" trigger={<PaletteIcon className="size-4" />}>
          {(['textColor', 'backgroundColor'] as const)
            .filter((style) => style in editor.schema.styleSchema)
            .map((style, i) => (
              <MenuGroup key={style}>
                {i > 0 && <MenuSeparator />}
                <MenuGroupLabel>
                  {style === 'textColor' ? '글자 색상' : '배경 색상'}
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
                    {label}
                  </MenuItem>
                ))}
              </MenuGroup>
            ))}
        </EditorMenu>
      )}
      {state.blocks.some(
        (block) => 'textAlignment' in editor.schema.blockSchema[block.type].propSchema,
      ) && (
        <EditorMenu label="문단 정렬" trigger={<AlignLeftIcon className="size-4" />}>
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
              {label}
            </MenuItem>
          ))}
        </EditorMenu>
      )}
      {isInline && 'link' in editor.schema.inlineContentSchema && (
        <EditorAction
          label="링크 추가"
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
        <span className="px-2 text-xs text-muted-foreground">블록을 선택했어요</span>
      )}
    </Toolbar>
  );
}
