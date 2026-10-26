import type { ReactNode } from 'react';

import type {
  PostPaywallPreview,
  PostPaywallPreviewItem,
} from '~/common/utils/paywall-structure-preview';

import styles from './paywall-purchase-card.module.css';

const PAGE_WIDTH = 132;
const PAGE_HEIGHT = 216;
const PAGE_GAP = 10;
const CONTENT_WIDTH = 108;

function itemHeight(item: PostPaywallPreviewItem) {
  switch (item.type) {
    case 'heading':
      return 17;
    case 'media':
      return 28 + item.size * 12;
    case 'table':
      return 24 + item.size * 8;
    case 'divider':
      return 10;
    default:
      return 10 + item.size * 14;
  }
}

function MiniatureBlock({ item }: { item: PostPaywallPreviewItem }) {
  const height = itemHeight(item);
  if (item.type === 'divider') {
    return <rect y={4} width={CONTENT_WIDTH} height={1} opacity={0.24} />;
  }
  if (item.type === 'media') {
    return <rect width={CONTENT_WIDTH} height={height - 7} rx={3} opacity={0.25} />;
  }
  if (item.type === 'table') {
    const tableHeight = height - 7;
    return (
      <g>
        <rect width={CONTENT_WIDTH} height={tableHeight} rx={2} opacity={0.12} />
        <g stroke="currentColor" strokeWidth={1} opacity={0.32}>
          {[1, 2].map((column) => (
            <path key={column} d={`M${column * 36} 0v${tableHeight}`} />
          ))}
          {[1, 2, 3].map((row) => (
            <path key={row} d={`M0 ${(row * tableHeight) / 4}h${CONTENT_WIDTH}`} />
          ))}
        </g>
      </g>
    );
  }
  if (item.type === 'heading') {
    return <rect width={item.size === 1 ? 61 : 86} height={7} rx={1.5} opacity={0.6} />;
  }

  const lineCount = item.size * 2;
  const inset = item.type === 'quote' || item.type === 'list' ? 8 : 0;
  return (
    <g>
      {item.type === 'quote' && <rect width={2} height={height - 9} opacity={0.35} />}
      {item.type === 'code' && (
        <rect
          x={-3}
          y={-3}
          width={CONTENT_WIDTH + 6}
          height={height - 4}
          rx={3}
          opacity={0.1}
        />
      )}
      {Array.from({ length: lineCount }, (_, line) => (
        <g key={line}>
          {item.type === 'list' && (
            <circle cx={2} cy={line * 7 + 2} r={1.4} opacity={0.48} />
          )}
          <rect
            x={inset}
            y={line * 7}
            // Widths are a fixed visual pattern, never character or word lengths.
            width={
              (line === lineCount - 1 ? 65 : line % 3 === 1 ? 94 : CONTENT_WIDTH) - inset
            }
            height={3}
            rx={1}
            opacity={0.44}
          />
        </g>
      ))}
    </g>
  );
}

/** This draws only coarse, allowlisted geometry. Blurring is visual decoration;
 * no protected strings, file IDs, or media URLs ever reach these SVG nodes. */
export function PaywallStructureArtwork({ preview }: { preview: PostPaywallPreview }) {
  if (!preview.items.length) return null;

  const pageCount = Math.min(
    preview.items.length,
    preview.density === 'long' ? 3 : preview.density === 'medium' ? 2 : 1,
  );
  const totalHeight = preview.items.reduce(
    (height, item) => height + itemHeight(item),
    0,
  );
  const pages: PostPaywallPreviewItem[][] = Array.from({ length: pageCount }, () => []);
  let pageIndex = 0;
  let consumedHeight = 0;
  preview.items.forEach((item, index) => {
    if (
      pageIndex < pageCount - 1 &&
      pages[pageIndex].length &&
      (consumedHeight >= (totalHeight * (pageIndex + 1)) / pageCount ||
        preview.items.length - index <= pageCount - pageIndex - 1)
    ) {
      pageIndex += 1;
    }
    pages[pageIndex].push(item);
    consumedHeight += itemHeight(item);
  });

  return (
    <div
      className={styles.structureArtwork}
      data-slot="paywall-structure-artwork"
      aria-hidden="true"
    >
      <svg
        viewBox={`0 0 ${pageCount * PAGE_WIDTH + (pageCount - 1) * PAGE_GAP} ${PAGE_HEIGHT}`}
        focusable="false"
        className={styles.structurePages}
      >
        {pages.map((items, index) => {
          let y = 0;
          const blocks: ReactNode[] = items.map((item, blockIndex) => {
            const offset = y;
            y += itemHeight(item);
            return (
              <g key={blockIndex} transform={`translate(0 ${offset})`}>
                <MiniatureBlock item={item} />
              </g>
            );
          });
          return (
            <g key={index} transform={`translate(${index * (PAGE_WIDTH + PAGE_GAP)} 0)`}>
              <rect
                x={0.5}
                y={0.5}
                width={PAGE_WIDTH - 1}
                height={PAGE_HEIGHT - 1}
                rx={4}
                fill="currentColor"
                fillOpacity={0.05}
                stroke="currentColor"
                strokeOpacity={0.2}
              />
              <g
                transform={`translate(12 13) scale(1 ${Math.min(1, (PAGE_HEIGHT - 26) / y)})`}
                fill="currentColor"
              >
                {blocks}
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
