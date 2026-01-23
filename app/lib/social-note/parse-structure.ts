// social-structure-to-markdown.ts
import type {
  ContentBlock,
  InlineNode,
  ListBlock,
  PaywallBlock,
  SocialStructure,
  TableBlock,
} from '~/lib/social-note/types/social-block';

import { formatQuery, truncateString } from '../utils';

type Options = {
  // 검색/미리보기용이면 이미지/비디오/임베드 같은 비텍스트를 최대한 짧게 처리
  compactMedia?: boolean;
  // markdown 렌더러에 따라 hard line break(\n) vs two-space break("  \n")가 다를 수 있어 옵션화
  hardLineBreak?: boolean;
  // mention 출력 포맷 결정
  mentionFormat?: 'handle' | 'nameOrHandle';

  // ✅ paywall 링크 생성용(추가)
  socialId?: string; // Social._id string
  baseUrl?: string; // e.g. https://boutlet.com (또는 API 도메인)
  x402PurchasePath?: string; // e.g. /x402/paywall (API 엔드포인트)
  x402SchemaUrl?: string; // e.g. https://docs.boutlet.com/x402
  // 링크에서 노출할 payTo 줄임 여부
  shortenAddress?: boolean; // default false
};

const DEFAULT_OPTIONS: Required<Options> = {
  compactMedia: false,
  hardLineBreak: true,
  mentionFormat: 'handle',
  socialId: undefined,
  baseUrl: undefined,
  x402PurchasePath: '/md/socials', // ✅ 기본값(원하는 경로로 바꾸면 됨)
  x402SchemaUrl: undefined,
  shortenAddress: false,
};

/** 구조화 문서 → 하나의 markdown plain text */
export function structureToMarkdown(
  structure?: SocialStructure,
  options?: Options,
): string {
  if (!structure?.blocks?.length) return '';

  const opt = { ...DEFAULT_OPTIONS, ...(options ?? {}) };

  const lines: string[] = [];

  for (const block of structure.blocks as any as Array<{ type: string } & ContentBlock>) {
    const md = blockToMarkdown(block, opt);
    if (md == null) continue;

    // md가 여러 줄일 수 있으니 그대로 push
    lines.push(md);
  }

  // 블록 간 빈 줄(마크다운 단락 구분)
  return normalizeNewlines(lines.join('\n\n')).trim();
}

/** 블록 → markdown */
function blockToMarkdown(
  block: { type: string } & ContentBlock,
  opt: Required<Options>,
): string | null {
  switch (block.type) {
    case 'paragraph': {
      const text = inlineNodesToMarkdown(block.children ?? [], opt);
      return text.trim() ? text : '';
    }

    case 'heading': {
      const level = Math.min(Math.max(block.level ?? 1, 1), 6);
      const title = inlineNodesToMarkdown(block.children ?? [], opt).trim();
      if (!title) return '';
      return `${'#'.repeat(level)} ${title}`;
    }

    case 'quote': {
      const body = inlineNodesToMarkdown(block.children ?? [], opt).trim();
      const cite = (block.cite ?? '').trim();

      const quoteLines = body ? body.split('\n') : [''];
      const md = quoteLines.map((l) => `> ${l}` as const).join('\n');

      // cite는 마크다운 표준이 딱 정해진 게 없어서 간단히 꼬리로 붙임
      return cite ? `${md}\n>\n> — ${escapeMarkdownText(cite)}` : md;
    }

    case 'list': {
      return listToMarkdown(block as any as ListBlock, opt);
    }

    case 'code': {
      const lang = (block.language ?? '').trim();
      const filename = (block.filename ?? '').trim();
      const code = block.code ?? '';

      const fenceInfo = [lang, filename ? `title="${filename}"` : '']
        .filter(Boolean)
        .join(' ')
        .trim();

      return `\`\`\`${fenceInfo}\n${code}\n\`\`\``;
    }

    case 'divider': {
      return `---`;
    }

    case 'image': {
      const alt = escapeMarkdownText(block.alt ?? '');
      const url =
        block.image?.originalUrl ??
        block.image?.largeUrl ??
        block.image?.mediumUrl ??
        block.image?.smallUrl ??
        block.image?.xLargeUrl ??
        '';

      const caption = inlineNodesToMarkdown(block.caption ?? [], opt).trim();

      if (opt.compactMedia) {
        // 텍스트 중심 저장용: URL만 남기거나 짧게
        const label = caption || alt || 'image';
        return url ? `[${label}](${url})` : label;
      }

      const img = url ? `![${alt}](${url})` : `![${alt}]()`;
      return caption ? `${img}\n\n*${caption}*` : img;
    }

    case 'video': {
      const url = block.resource?.url ?? '';
      const caption = inlineNodesToMarkdown(block.caption ?? [], opt).trim();

      if (opt.compactMedia) {
        const label = caption || 'video';
        return url ? `[${label}](${url})` : label;
      }

      // 마크다운 표준 비디오 태그가 없으니 링크로
      return url ? `[▶ ${caption || 'video'}](${url})` : caption || 'video';
    }

    case 'embed': {
      const title = (block.title ?? '').trim();
      const url = (block.url ?? '').trim();

      if (opt.compactMedia) {
        const label = title || `${block.provider ?? 'embed'}`;
        return url ? `[${label}](${url})` : label;
      }

      const label = title || `${block.provider ?? 'embed'}`;
      return url ? `[${label}](${url})` : label;
    }

    case 'table': {
      return tableToMarkdown(block as any as TableBlock, opt);
    }

    case 'html': {
      // plain markdown 문서로 뽑는 목적이면, HTML은 보통 제거/치환
      // (원하면 stripHtml() 같은 걸 붙여서 텍스트만 추출 가능)
      return opt.compactMedia ? '' : `<!-- html omitted -->`;
    }

    case 'paywall': {
      const pw = block as any as PaywallBlock;
      // ---- 메타 추출
      const cfg = pw.config ?? ({} as any);
      const price = String(cfg.price ?? '').trim();
      const token = String(cfg.token ?? '').trim();
      const network = String(cfg.network ?? '').trim();
      const payTo = String(cfg.payTo ?? '').trim();
      const title = String(cfg.title ?? '').trim();
      const desc = String(cfg.contentDescription ?? '').trim();
      // preview 텍스트 (선택)
      const previewText = inlineNodesToMarkdown(pw.preview ?? [], opt).trim();
      // ---- 링크 생성
      // baseUrl + purchasePath?socialId=...&key=...
      // (서버 라우팅이 다르면 query/key 방식만 맞춰주세요)
      const base = (opt.baseUrl ?? '').replace(/\/$/, '');
      const socialId = opt.socialId ?? '';
      const key = String(pw.key ?? '').trim();
      // socialId/key 없으면 링크를 만들 수 없으니 안전 처리
      const query = formatQuery({ key });
      const purchaseUrl =
        base && socialId && key
          ? `${base}${opt.x402PurchasePath}/${socialId}/paywalls?${query}`
          : '';
      // 스키마 문서 링크는 고정 URL (선택)
      const schemaUrl = (opt.x402SchemaUrl ?? '').trim();
      // payTo 축약
      const payToLabel = payTo && opt.shortenAddress ? truncateString(payTo, 16) : payTo;
      // HTML 주석 앵커 (BEGIN/END)
      // - 파서/치환 안정성을 위해 한 줄에 필요한 값만 넣고 줄바꿈 없이 유지
      // - key는 필수, socialId는 권장
      const anchorBegin = `<!--PAYWALL:BEGIN socialId=${socialId || '-'} key=${key || '-'}-->`;
      const anchorEnd = `<!--PAYWALL:END-->`;
      // ---- 마크다운 카드 구성 (AEO-friendly)
      // heading은 너무 강하면 검색/요약에서 구조가 깨질 수 있어 blockquote 형태가 무난
      const lines: string[] = [];
      // BEGIN
      lines.push(anchorBegin);
      lines.push(
        `> 🔒 **Paywalled content**${title ? ` — ${escapeMarkdownText(title)}` : ''}`,
      );
      // 카드 본문 (blockquote)
      lines.push(`> - key: \`${escapeMarkdownText(key)}\``);
      // price/token/network/payTo는 에이전트가 결제 판단에 직접 쓰는 정보라 남겨두는 게 좋음
      if (price || token || network) {
        const p = [price && `${price}`, token && `${token}`, network && `on ${network}`]
          .filter(Boolean)
          .join(' ');
        if (p.trim()) lines.push(`> - price: **${escapeMarkdownText(p.trim())}**`);
      }
      if (payToLabel) lines.push(`> - payTo: \`${escapeMarkdownText(payToLabel)}\``);
      if (desc) lines.push(`> - description: ${escapeMarkdownText(desc)}`);
      if (previewText) lines.push(`> - preview: ${escapeMarkdownText(previewText)}`);
      // 링크 2종: Purchase(필수), API schema(선택)
      if (purchaseUrl) {
        lines.push(
          `> - Unlock (x402): [Pay to unlock and fetch content](${purchaseUrl})`,
        );
      } else {
        // 컨텍스트 부족 시에도 "결제 필요" 정보는 남겨줌
        lines.push(`> - Unlock (x402): *(missing socialId/baseUrl to build link)*`);
      }
      if (schemaUrl) {
        lines.push(`> - API schema: [x402 spec](${schemaUrl})`);
      }
      // END
      lines.push(anchorEnd);
      return lines.join('\n');
    }

    default:
      return '';
  }
}

/** 인라인 노드 배열 → markdown 인라인 문자열 */
function inlineNodesToMarkdown(nodes: InlineNode[], opt: Required<Options>): string {
  const parts: string[] = [];

  for (const node of nodes ?? []) {
    parts.push(inlineNodeToMarkdown(node, opt));
  }

  return parts.join('');
}

/** 인라인 노드 → markdown */
function inlineNodeToMarkdown(node: InlineNode, opt: Required<Options>): string {
  switch (node.type) {
    case 'text': {
      let t = escapeMarkdownText(node.text ?? '');

      // mark 적용(중첩 순서는 취향/정책에 따라 고정)
      // code는 다른 마크보다 우선하는 편이 안전
      if (node.mark?.code) t = `\`${escapeBackticks(node.text ?? '')}\``;
      if (node.mark?.bold) t = wrapIfNotEmpty(t, '**');
      if (node.mark?.italic) t = wrapIfNotEmpty(t, '*');
      if (node.mark?.underline) {
        // markdown underline 표준이 없어서 HTML 태그 쓰거나 무시
        // 여기서는 plain 목적이라 무시
      }
      if (node.mark?.strike) t = wrapIfNotEmpty(t, '~~');

      // style(textColor/backgroundColor)는 markdown에서 보통 표현 불가 → 무시
      return t;
    }

    case 'link': {
      const text =
        inlineNodesToMarkdown(node.children ?? [], opt).trim() || node.title || node.href;
      const label = escapeMarkdownText(text);
      const href = (node.href ?? '').trim();
      return href ? `[${label}](${href})` : label;
    }

    case 'br': {
      return opt.hardLineBreak ? '\n' : '  \n';
    }

    // 타입 정의에 mention이 빠져있는데(스키마에는 있음) 실제 데이터에 있을 수 있으니 방어적으로 처리
    default: {
      const anyNode = node as any;
      if (anyNode.type === 'mention') {
        const handle = (anyNode.handle ?? '').trim();
        const name = (anyNode.name ?? '').trim();

        if (opt.mentionFormat === 'nameOrHandle') {
          const label = name || handle;
          return label ? `@${escapeMarkdownText(label)}` : '@unknown';
        }
        return handle ? `@${escapeMarkdownText(handle)}` : '@unknown';
      }
      return '';
    }
  }
}

/** list → markdown (nested depth 지원) */
function listToMarkdown(list: ListBlock, opt: Required<Options>, depth = 0): string {
  const kind = list.kind ?? (list.ordered ? 'ordered' : 'bullet');
  const ordered = kind === 'ordered';
  const isCheck = kind === 'check';

  const start = list.start && list.start > 0 ? list.start : 1;
  const items = list.items ?? [];

  const lines: string[] = [];

  items.forEach((item, idx) => {
    const content = inlineNodesToMarkdown(item.children ?? [], opt).trim();

    // CommonMark 호환을 위해 2~4 spaces 중 하나를 선택해야 하는데,
    // 실무에서는 2 spaces가 가장 무난하게 렌더러들이 잘 먹습니다.
    const indent = '  '.repeat(depth);

    // prefix 결정
    let prefix: string;
    if (isCheck) {
      const mark = item.checked ? 'x' : ' ';
      prefix = `- [${mark}] `;
    } else if (ordered) {
      prefix = `${start + idx}. `;
    } else {
      prefix = `- `;
    }

    // 빈 줄/빈 아이템도 보존하고 싶으면 content가 ''일 때도 prefix만 출력
    const line = `${indent}${prefix}${content}`;
    lines.push(line);

    // ✅ 하위 리스트 재귀 출력 (아이템 아래에 붙이기)
    const sublists = (item as any).sublists as ListBlock[] | undefined;
    if (sublists?.length) {
      for (const sub of sublists) {
        const subMd = listToMarkdown(sub, opt, depth + 1);
        if (subMd.trim()) lines.push(subMd);
      }
    }
  });

  return lines.join('\n');
}

/** table → markdown */
function tableToMarkdown(table: TableBlock, opt: Required<Options>): string {
  const headers = table.headers ?? [];
  const rows = table.rows ?? [];

  // 헤더가 없는데 row만 있으면 첫 row를 헤더로 승격할지 정책 필요.
  // 여기서는 헤더 없으면 기본 헤더 생성.
  const colCount = headers.length || (rows[0]?.length ?? 0);

  if (!colCount) return '';

  const h = headers.length
    ? headers
    : Array.from({ length: colCount }, (_, i) => `col${i + 1}`);
  const headerLine = `| ${h.map(escapePipe).join(' | ')} |`;
  const sepLine = `| ${h.map(() => '---').join(' | ')} |`;

  const bodyLines = rows.map((r) => {
    const filled = Array.from({ length: colCount }, (_, i) => r?.[i] ?? '');
    return `| ${filled.map((c) => escapePipe(escapeMarkdownText(String(c)))).join(' | ')} |`;
  });

  const caption = inlineNodesToMarkdown(table.caption ?? [], opt).trim();
  const captionLine = caption ? `\n\n*${caption}*` : '';

  return [headerLine, sepLine, ...bodyLines].join('\n') + captionLine;
}

/** helpers */

function wrapIfNotEmpty(text: string, wrapper: string): string {
  return text ? `${wrapper}${text}${wrapper}` : text;
}

function escapeMarkdownText(text: string): string {
  // 최소한의 escape: 문장용 plain markdown을 망가뜨리는 문자들
  // 상황에 따라 더 강화할 수 있음.
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/`/g, '\\`')
    .replace(/\*/g, '\\*')
    .replace(/_/g, '\\_')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/#/g, '\\#');
}

function escapeBackticks(text: string): string {
  // 코드 인라인용: 백틱만 최소 escape
  return String(text).replace(/`/g, '\\`');
}

function escapePipe(text: string): string {
  // table 셀에서 |는 escape 필요
  return text.replace(/\|/g, '\\|');
}

function normalizeNewlines(s: string): string {
  return s.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}
