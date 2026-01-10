import type {
  ContentBlock,
  InlineNode,
  ListBlock,
  ListItem,
  ListKind,
  SocialInlineStyle,
  SocialStructure,
} from './types/social-block';

function inlineStyleToSocial(inline: any): any {
  const mark =
    inline.styles && Object.keys(inline.styles).length
      ? {
          ...(inline.styles.bold && { bold: inline.styles.bold }),
          ...(inline.styles.italic && { italic: inline.styles.italic }),
          ...(inline.styles.underline && { underline: inline.styles.underline }),
          ...(inline.styles.strike && { strike: inline.styles.strike }),
          ...(inline.styles.code && { code: inline.styles.code }),
        }
      : undefined;
  const style: SocialInlineStyle =
    inline.styles && Object.keys(inline.styles).length
      ? {
          ...(inline.styles.textColor && { textColor: inline.styles.textColor }),
          ...(inline.styles.backgroundColor && {
            backgroundColor: inline.styles.backgroundColor,
          }),
        }
      : undefined;
  return {
    ...(Object.keys(mark || {}).length && { mark }),
    ...(Object.keys(style || {}).length && { style }),
  };
}

function blockPropsToSocial(block: any): any {
  if (!block.props) return {};
  return {
    ...(block.props.textAlignment && { textAlign: block.props.textAlignment }),
  };
}

function bnListTypeToKind(type: string): ListKind | null {
  if (type === 'bulletListItem') return 'bullet';
  if (type === 'numberedListItem') return 'ordered';
  if (type === 'checkListItem') return 'check';
  return null;
}

function bnListItemsToListBlocks(listItemBlocks: any[]): ListBlock[] {
  const out: ListBlock[] = [];
  let i = 0;

  while (i < listItemBlocks.length) {
    const kind = bnListTypeToKind(listItemBlocks[i]?.type);
    if (!kind) {
      i++;
      continue;
    }

    // 같은 kind가 연속되는 run을 하나의 ListBlock으로
    const items: ListItem[] = [];
    while (
      i < listItemBlocks.length &&
      bnListTypeToKind(listItemBlocks[i]?.type) === kind
    ) {
      items.push(bnListItemToSocial(listItemBlocks[i]));
      i++;
    }

    out.push({
      type: 'list',
      kind,
      ordered: kind === 'ordered',
      items,
      // style textAlign은 적용하지 않음
      // tight/start 등은 BN에 따로 없으니 필요하면 기본값 처리
    });
  }

  return out;
}

function bnListItemToSocial(itemBlock: any): ListItem {
  const checked =
    itemBlock.type === 'checkListItem' ? !!itemBlock.props?.checked : undefined;

  const childrenInline = (itemBlock.content ?? [])
    .map(bnInlineToInlineNode)
    .filter(Boolean) as InlineNode[];

  // ✅ itemBlock.children 는 "nested listItem blocks"
  const nestedBlocks = Array.isArray(itemBlock.children) ? itemBlock.children : [];
  const sublists = bnListItemsToListBlocks(nestedBlocks); // 재귀 그룹핑

  return {
    children: childrenInline,
    ...(typeof checked === 'boolean' ? { checked } : {}),
    ...(sublists.length ? { sublists } : {}),
  };
}

// --------------------
// inline 변환
// --------------------
export function bnInlineToInlineNode(inline: any): InlineNode | null {
  if (!inline || typeof inline !== 'object') return null;

  switch (inline.type) {
    case 'text': {
      const { mark, style } = inlineStyleToSocial(inline);
      return {
        type: 'text',
        text: inline.text ?? '',
        ...(Object.keys(mark || {}).length && { mark }),
        ...(Object.keys(style || {}).length && { style }),
      };
    }

    case 'mention':
      return {
        type: 'text',
        text: `@{${inline.props?.id ?? ''}}`,
        handle: inline.props?.id,
        name: inline.props?.name,
        avatarUrl: inline.props?.avatarUrl,
      };

    case 'link':
      return {
        type: 'link',
        href: inline.href,
        title: inline.title,
        children: (inline.content ?? [])
          .map(bnInlineToInlineNode)
          .filter(Boolean) as InlineNode[],
      };

    case 'hardBreak':
      return { type: 'br' };

    default:
      return null;
  }
}

// --------------------
// block 변환
// --------------------
export function bnBlockToContentBlock(block: any): ContentBlock | null {
  if (!block || typeof block !== 'object') return null;
  const style = blockPropsToSocial(block);

  switch (block.type) {
    case 'paragraph':
      return {
        type: 'paragraph',
        children: (block.content ?? [])
          .map(bnInlineToInlineNode)
          .filter(Boolean) as InlineNode[],
        ...(Object.keys(style).length ? { style } : {}),
      };

    case 'heading':
      return {
        type: 'heading',
        level: block.props?.level ?? 1,
        id: block.props?.id,
        children: (block.content ?? [])
          .map(bnInlineToInlineNode)
          .filter(Boolean) as InlineNode[],
        ...(Object.keys(style).length ? { style } : {}),
      };

    case 'quote':
      return {
        type: 'quote',
        cite: block.props?.cite,
        children: (block.content ?? [])
          .map(bnInlineToInlineNode)
          .filter(Boolean) as InlineNode[],
        ...(Object.keys(style).length ? { style } : {}),
      };

    case 'list':
      return {
        type: 'list',
        ordered: block.props?.ordered,
        start: block.props?.start,
        tight: block.props?.tight,
        items: (block.children ?? []).map((item: any) => ({
          children: (item.content ?? [])
            .map(bnInlineToInlineNode)
            .filter(Boolean) as InlineNode[],
        })),
        ...(Object.keys(style).length ? { style } : {}),
      };

    case 'code':
      return {
        type: 'code',
        language: block.props?.language,
        filename: block.props?.filename,
        code: block.props?.code ?? '',
        ...(Object.keys(style).length ? { style } : {}),
      };

    case 'image':
      return {
        type: 'image',
        image: block.props?.image,
        alt: block.props?.alt,
        align: block.props?.align,
        caption: (block.props?.caption ?? [])
          .map(bnInlineToInlineNode)
          .filter(Boolean) as InlineNode[],
        ...(Object.keys(style).length ? { style } : {}),
      };

    case 'video':
      return {
        type: 'video',
        resource: block.props?.resource,
        autoplay: block.props?.autoplay,
        loop: block.props?.loop,
        muted: block.props?.muted,
        controls: block.props?.controls,
        caption: (block.props?.caption ?? [])
          .map(bnInlineToInlineNode)
          .filter(Boolean) as InlineNode[],
        ...(Object.keys(style).length ? { style } : {}),
      };

    case 'divider':
      return { type: 'divider' };

    case 'html':
      return { type: 'html', html: block.props?.html ?? '' };

    case 'table':
      return {
        type: 'table',
        headers: block.props?.headers,
        rows: block.props?.rows ?? [],
        caption: (block.props?.caption ?? [])
          .map(bnInlineToInlineNode)
          .filter(Boolean) as InlineNode[],
      };

    case 'embed':
      return {
        type: 'embed',
        provider: block.props?.provider,
        url: block.props?.url,
        html: block.props?.html,
        title: block.props?.title,
        width: block.props?.width,
        height: block.props?.height,
      };

    default:
      return null;
  }
}

// --------------------
// 전체 변환
// --------------------
export function blockNoteToSocialStructure(blocks: any[]): SocialStructure {
  const out: ContentBlock[] = [];
  let i = 0;

  while (i < blocks.length) {
    const kind = bnListTypeToKind(blocks[i]?.type);

    // ✅ listItem run 처리
    if (kind) {
      const run: any[] = [];
      while (i < blocks.length && bnListTypeToKind(blocks[i]?.type)) {
        run.push(blocks[i]);
        i++;
      }
      out.push(...bnListItemsToListBlocks(run)); // kind가 섞이면 내부에서 분리됨
      continue;
    }

    // ✅ 일반 블록 처리
    const converted = bnBlockToContentBlock(blocks[i]);
    if (converted) out.push(converted);
    i++;
  }

  return { blocks: out as any };
}
