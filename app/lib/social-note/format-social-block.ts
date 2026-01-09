import type {
  ContentBlock,
  InlineNode,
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
        type: 'list',
        props: {
          ...styleProps,
          ordered: block.ordered,
          start: block.start,
          tight: block.tight,
        },
        children: block.items.map((it) => ({
          type: 'listItem',
          content: it.children.map(inlineNodeToBnInline),
        })),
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
  return structure.blocks.map((b) => contentBlockToBnBlock(b as any)).filter(Boolean);
}
