import type {
  ContentBlock,
  InlineNode,
  ListBlock,
  ListItem,
  ListKind,
  PaywallExtracted,
  SocialInlineStyle,
  SocialStructureWithPaywalls,
} from './types/social-block';

function asArray<T = any>(v: any): T[] {
  return Array.isArray(v) ? v : [];
}

function bnCaptionToInlineNodes(caption: any): InlineNode[] {
  if (Array.isArray(caption)) {
    return caption.map(bnInlineToInlineNode).filter(Boolean) as InlineNode[];
  }
  if (typeof caption === 'string') {
    const text = caption.trim();
    return text ? ([{ type: 'text', text }] as InlineNode[]) : [];
  }
  return [];
}

function socialImageFromBnUrl(url: string) {
  // 확장자로 대충 contentType 추정 (정확한 값은 업로드/메타에서 채우는 걸 권장)
  const lower = url.toLowerCase();
  const contentType = lower.endsWith('.png')
    ? 'image/png'
    : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
      ? 'image/jpeg'
      : lower.endsWith('.webp')
        ? 'image/webp'
        : lower.endsWith('.gif')
          ? 'image/gif'
          : 'application/octet-stream';
  return {
    isPublic: true,
    contentType,
    originalUrl: url,
  };
}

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
    ...(block.props.width && { width: block.props.width }),
    ...(block.props.previewWidth && { width: block.props.previewWidth }),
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
        children: asArray(inline.content)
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
        children: asArray(block.content)
          .map(bnInlineToInlineNode)
          .filter(Boolean) as InlineNode[],
        ...(Object.keys(style).length && { style }),
      };

    case 'heading':
      return {
        type: 'heading',
        level: block.props?.level ?? 1,
        id: block.props?.id,
        children: asArray(block.content)
          .map(bnInlineToInlineNode)
          .filter(Boolean) as InlineNode[],
        ...(Object.keys(style).length && { style }),
      };

    case 'quote':
      return {
        type: 'quote',
        cite: block.props?.cite,
        children: asArray(block.content)
          .map(bnInlineToInlineNode)
          .filter(Boolean) as InlineNode[],
        ...(Object.keys(style).length && { style }),
      };

    case 'list':
      return {
        type: 'list',
        ordered: block.props?.ordered,
        start: block.props?.start,
        tight: block.props?.tight,
        items: asArray(block.children).map((item: any) => ({
          children: asArray(item.content)
            .map(bnInlineToInlineNode)
            .filter(Boolean) as InlineNode[],
        })),
        ...(Object.keys(style).length && { style }),
      };

    case 'code':
      return {
        type: 'code',
        language: block.props?.language,
        filename: block.props?.filename,
        code: block.props?.code ?? '',
        ...(Object.keys(style).length && { style }),
      };

    case 'image': {
      const url = block.props?.url;
      const imageFromProps = block.props?.image;
      const image =
        imageFromProps && typeof imageFromProps === 'object'
          ? imageFromProps
          : typeof url === 'string' && url.length
            ? socialImageFromBnUrl(url)
            : null;
      if (!image) return null;
      const align = style?.textAlign;
      return {
        type: 'image',
        image,
        ...(align && { align }),
        caption: bnCaptionToInlineNodes(block.props?.caption),
        ...(Object.keys(style).length && { style }),
      };
    }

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
        ...(Object.keys(style).length && { style }),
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

    case 'paywall': {
      const key = String(
        block.id ?? block.props?.id ?? `paywall_${Math.random().toString(36).slice(2)}`,
      );
      return {
        type: 'paywall',
        key,
        config: {
          price: String(block.props?.price ?? '1'),
          token: String(block.props?.token ?? 'USDC') as any,
          network: String(block.props?.network ?? 'base'),
          payTo: String(block.props?.payTo ?? ''),
          title: String(block.props?.title ?? ''),
          contentDescription: String(block.props?.contentDescription ?? ''),
        },
        // preview: [{ type: 'text', text: '유료 콘텐츠입니다. 결제 후 열람 가능합니다.' }],
        ...(Object.keys(style).length && { style }),
      } as any;
    }

    default:
      return null;
  }
}

// --------------------
// 전체 변환
// --------------------
export function blockNoteToSocialStructure(
  blocks: any[],
  parsePaywall = true,
): SocialStructureWithPaywalls {
  const out: ContentBlock[] = [];
  const paywallContents: PaywallExtracted[] = [];

  let i = 0;
  while (i < blocks.length) {
    const kind = bnListTypeToKind(blocks[i]?.type);

    if (kind) {
      const run: any[] = [];
      while (i < blocks.length && bnListTypeToKind(blocks[i]?.type)) {
        run.push(blocks[i]);
        i++;
      }
      out.push(...bnListItemsToListBlocks(run));
      continue;
    }

    const b = blocks[i];

    // ✅ paywall 특별 처리
    if (parsePaywall && b?.type === 'paywall') {
      const paywallBlock = bnBlockToContentBlock(b) as any; // type:'paywall'
      if (paywallBlock) out.push(paywallBlock);

      // 유료 children 추출 → 별도 구조로 변환
      const children = Array.isArray(b.children) ? b.children : [];
      const extracted = blockNoteToSocialStructure(children, false); // 재귀 호출 시 paywall 무시

      if (paywallBlock?.key) {
        paywallContents.push({
          key: paywallBlock.key,
          config: paywallBlock.config,
          structure: extracted.structure,
        });
      }

      i++;
      continue;
    }

    const converted = bnBlockToContentBlock(b);
    if (converted) out.push(converted);
    i++;
  }

  return { structure: { blocks: out }, paywallContents };
}
