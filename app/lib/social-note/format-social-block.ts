import type {
  ContentBlock,
  InlineNode,
  ListBlock,
  ListKind,
  SocialBlock,
  SocialStructure,
} from './types/social-block';

function inlineStyleToBnProps(node: InlineNode): any {
  if (node.type !== 'text') return {};
  const styles = {
    ...(node.mark ?? {}),
    ...(node.style?.textColor && { textColor: node.style.textColor }),
    ...(node.style?.backgroundColor && {
      backgroundColor: node.style.backgroundColor,
    }),
  };
  return styles;
}

function blockStyleToBnProps(block: SocialBlock): any {
  if (!block.style) return {};
  return {
    ...(block.style.textAlign && { textAlignment: block.style.textAlign }),
  };
}

function kindToBnListItemType(kind: ListKind): string {
  if (kind === 'bullet') return 'bulletListItem';
  if (kind === 'ordered') return 'numberedListItem';
  return 'checkListItem';
}

function socialListBlockToBnBlocks(block: ListBlock, styleProps: any): any[] {
  const kind = block.kind ?? (block.ordered ? 'ordered' : 'bullet');

  const type = kindToBnListItemType(kind);

  return block.items.map((it) => {
    const childBnBlocks: any[] = [];

    // ✅ sublists(ListBlock[]) -> children(listItem blocks[])
    if (it.sublists?.length) {
      for (const sub of it.sublists) {
        const subStyleProps = styleProps; // 또는 필요시 별도
        childBnBlocks.push(...socialListBlockToBnBlocks(sub, subStyleProps));
      }
    }

    return {
      type,
      props: {
        ...styleProps,
        ...(kind === 'check' ? { checked: !!it.checked } : {}),
      },
      content: it.children.map(inlineNodeToBnInline),
      children: childBnBlocks,
    };
  });
}

// --------------------
// inline 변환
// --------------------
export function inlineNodeToBnInline(node: InlineNode): any {
  switch (node.type) {
    case 'text': {
      if (node.handle) {
        return {
          type: 'mention',
          props: {
            id: node.handle,
            name: node.name,
            avatarUrl: node.avatarUrl,
          },
        };
      }
      const styles = inlineStyleToBnProps(node);
      return {
        type: 'text',
        text: node.text,
        ...(Object.keys(styles).length ? { styles } : {}),
      };
    }

    case 'link':
      return {
        type: 'link',
        href: node.href,
        title: node.title,
        content: node.children.map(inlineNodeToBnInline),
      };

    case 'br':
      return { type: 'hardBreak' };

    default:
      return null;
  }
}

// --------------------
// block 변환 (style 복원)
// --------------------
export function contentBlockToBnBlock(block: ContentBlock): any {
  const styleProps = blockStyleToBnProps(block as SocialBlock);

  switch (block.type) {
    case 'paragraph':
      return {
        type: 'paragraph',
        props: styleProps,
        content: block.children.map(inlineNodeToBnInline),
      };

    case 'heading':
      return {
        type: 'heading',
        props: {
          ...styleProps,
          level: block.level,
          id: block.id,
        },
        content: block.children.map(inlineNodeToBnInline),
      };

    case 'quote':
      return {
        type: 'quote',
        props: {
          ...styleProps,
          cite: block.cite,
        },
        content: block.children.map(inlineNodeToBnInline),
      };

    case 'list':
      return {
        __multi: socialListBlockToBnBlocks(block as any, styleProps),
      };

    case 'code':
      return {
        type: 'code',
        props: {
          ...styleProps,
          language: block.language,
          filename: block.filename,
          code: block.code,
        },
      };

    case 'image':
      return {
        type: 'image',
        props: {
          ...styleProps,
          image: block.image,
          alt: block.alt,
          align: block.align,
          caption: block.caption?.map(inlineNodeToBnInline),
        },
      };

    case 'video':
      return {
        type: 'video',
        props: {
          ...styleProps,
          resource: block.resource,
          autoplay: block.autoplay,
          loop: block.loop,
          muted: block.muted,
          controls: block.controls,
          caption: block.caption?.map(inlineNodeToBnInline),
        },
      };

    case 'divider':
      return { type: 'divider', props: styleProps };

    case 'html':
      return {
        type: 'html',
        props: { ...styleProps, html: block.html },
      };

    case 'table':
      return {
        type: 'table',
        props: {
          ...styleProps,
          headers: block.headers,
          rows: block.rows,
          caption: block.caption?.map(inlineNodeToBnInline),
        },
      };

    case 'embed':
      return {
        type: 'embed',
        props: {
          ...styleProps,
          provider: block.provider,
          url: block.url,
          html: block.html,
          title: block.title,
          width: block.width,
          height: block.height,
        },
      };

    default:
      return null;
  }
}

// --------------------
// 전체 변환
// --------------------
export function socialStructureToBlockNote(structure: SocialStructure): any[] {
  const out: any[] = [];

  for (const b of structure.blocks) {
    const r = contentBlockToBnBlock(b as any);
    if (!r) continue;

    if (r.__multi && Array.isArray(r.__multi)) {
      out.push(...r.__multi);
    } else {
      out.push(r);
    }
  }

  return out;
}
