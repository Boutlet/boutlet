import type {
  ContentBlock,
  InlineNode,
  ListBlock,
  ListKind,
  SocialBlock,
  SocialPaywallContent,
  SocialStructure,
} from './types/social-block';

function pickBestImageUrl(image: any): string | undefined {
  if (!image || typeof image !== 'object') return undefined;
  // 우선순위: 원본 > 가장 큰 파생 > ... > preview
  return (
    image.originalUrl ||
    image.xLargeUrl ||
    image.largeUrl ||
    image.mediumUrl ||
    image.smallUrl ||
    image.previewUrl ||
    undefined
  );
}

function inlineNodesToPlainText(nodes?: InlineNode[]): string {
  if (!nodes?.length) return '';
  const parts: string[] = [];
  for (const n of nodes) {
    if (!n) continue;
    if (n.type === 'text') {
      // mention을 text에 handle로 구분하는 구조면 @handle로 복원
      if ((n as any).handle) parts.push(`@${(n as any).handle}`);
      else parts.push(n.text ?? '');
      continue;
    }

    if (n.type === 'link') {
      // 링크는 자식 텍스트를 우선 사용 (없으면 href)
      const label = inlineNodesToPlainText(n.children as any);
      parts.push(label || n.href || '');
      continue;
    }

    if (n.type === 'br') {
      parts.push('\n');
      continue;
    }
  }
  return parts.join('');
}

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
    ...(block.type !== 'image' &&
      typeof block.style.width === 'number' && { width: block.style.width }),
    ...(block.type === 'image' &&
      typeof block.style.width === 'number' && { previewWidth: block.style.width }),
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
// block 변환 (style 복원 + paywall 복원)
// --------------------
type BlockConvertCtx = {
  paywallByKey?: Map<string, SocialPaywallContent>;
  allowPaywallRestore?: boolean;
};

export function contentBlockToBnBlock(block: ContentBlock, ctx?: BlockConvertCtx): any {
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
          ...(block.id && { id: block.id }),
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

    case 'image': {
      const url = pickBestImageUrl((block as any).image);
      if (!url) return null;
      return {
        type: 'image',
        props: {
          ...styleProps,
          url,
          caption: inlineNodesToPlainText((block as any).caption),
        },
      };
    }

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

    case 'paywall': {
      const pw = block as any;
      const allow = ctx?.allowPaywallRestore !== false;
      const pc = allow ? ctx?.paywallByKey?.get(String(pw.key)) : undefined;
      // 유료 children 구조를 BN blocks로 변환 (중첩 paywall 복원 방지)
      const restoredChildren = pc?.structure?.blocks?.length
        ? socialStructureToBlockNote(pc.structure as any, undefined, false)
        : [
            {
              type: 'paragraph',
              props: {},
              content: [{ type: 'text', text: '' }],
              children: [],
            },
          ];

      return {
        id: String(pw.key),
        type: 'paywall',
        props: {
          ...styleProps,
          price: String(pw.config?.price ?? '1'),
          token: String(pw.config?.token ?? 'USDC'),
          network: String(pw.config?.network ?? 'base'),
          payTo: String(pw.config?.payTo ?? ''),
          title: String(pw.config?.title ?? ''),
          contentDescription: String(pw.config?.contentDescription ?? ''),
        },
        content: [],
        children: restoredChildren,
      };
    }

    default:
      return null;
  }
}

// --------------------
// 전체 변환
// --------------------
export function socialStructureToBlockNote(
  structure: SocialStructure,
  paywallContents?: SocialPaywallContent[],
  allowPaywallRestore = true,
): any[] {
  const out: any[] = [];

  const paywallByKey = new Map<string, SocialPaywallContent>();
  if (allowPaywallRestore) {
    for (const pc of paywallContents ?? []) {
      if (pc?.key) paywallByKey.set(String(pc.key), pc);
    }
  }

  for (const b of structure.blocks ?? []) {
    const r = contentBlockToBnBlock(b as any, {
      paywallByKey,
      allowPaywallRestore,
    });
    if (!r) continue;

    if (r.__multi && Array.isArray(r.__multi)) {
      out.push(...r.__multi);
    } else {
      out.push(r);
    }
  }

  return out;
}
