import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import type { TableBlock, TableCell } from '~/common/types/post-blocks-v1.types';

import type {
  PostDocumentI18nByBlockId,
  PostI18nLocale,
} from '../types/post-renderer.types';
import { useResolveInlineI18n } from '../utils/post-inline-i18n';
import { PostInlineRenderer } from './post-inline-renderer';

const MIN_COLUMN_WIDTH = 80;
const DEFAULT_CLAMP_MAX_HEIGHT = 240;

// 테이블 블록 렌더링 컴포넌트
function getColumnMinWidth(block: TableBlock, index: number) {
  const width = block.columnWidths?.[index];
  return typeof width === 'number' ? Math.max(width, MIN_COLUMN_WIDTH) : MIN_COLUMN_WIDTH;
}

// 셀의 텍스트 정렬에 따른 클래스 반환
function getCellTextAlignClass(cell: TableCell) {
  switch (cell.props?.textAlign) {
    case 'center':
      return 'text-center';
    case 'right':
      return 'text-right';
    case 'justify':
      return 'text-justify';
    case 'left':
    default:
      return 'text-left';
  }
}

// 셀의 텍스트 색상에 따른 클래스 반환
function getCellTextColorClass(cell: TableCell) {
  switch (cell.props?.textColor) {
    case 'gray':
      return 'text-gray-500 dark:text-gray-400';
    case 'brown':
      return 'text-amber-900 dark:text-amber-700';
    case 'red':
      return 'text-red-600 dark:text-red-400';
    case 'orange':
      return 'text-orange-500 dark:text-orange-300';
    case 'yellow':
      return 'text-yellow-500 dark:text-yellow-200';
    case 'green':
      return 'text-green-600 dark:text-green-400';
    case 'blue':
      return 'text-blue-600 dark:text-blue-400';
    case 'purple':
      return 'text-purple-600 dark:text-purple-400';
    case 'pink':
      return 'text-pink-500 dark:text-pink-400';
    default:
      return '';
  }
}

// 셀의 배경 색상에 따른 클래스 반환
function getCellBackgroundColorClass(cell: TableCell) {
  switch (cell.props?.backgroundColor) {
    case 'gray':
      return 'bg-gray-100 dark:bg-gray-800/70';
    case 'brown':
      return 'bg-amber-100 dark:bg-amber-950/40';
    case 'red':
      return 'bg-red-100 dark:bg-red-950/40';
    case 'orange':
      return 'bg-orange-100 dark:bg-orange-950/40';
    case 'yellow':
      return 'bg-yellow-100 dark:bg-yellow-950/40';
    case 'green':
      return 'bg-green-100 dark:bg-green-950/40';
    case 'blue':
      return 'bg-blue-100 dark:bg-blue-950/40';
    case 'purple':
      return 'bg-purple-100 dark:bg-purple-950/40';
    case 'pink':
      return 'bg-pink-100 dark:bg-pink-950/40';
    default:
      return '';
  }
}

function TableBodyCell({
  block,
  cell,
  cellIndex,
  rowIndex,
  i18nByBlockId,
  i18nLocale,
}: {
  block: TableBlock;
  cell: TableCell;
  cellIndex: number;
  rowIndex: number;
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  i18nLocale?: PostI18nLocale | null;
}) {
  const cellI18n = useResolveInlineI18n({
    i18nByBlockId,
    blockId: block.id,
    key: `row:${rowIndex}:cell:${cellIndex}`,
    locale: i18nLocale,
    sourceNodes: cell.content,
  });

  return (
    <td
      colSpan={cell.props?.colspan ?? 1}
      rowSpan={cell.props?.rowspan ?? 1}
      style={{ minWidth: `${getColumnMinWidth(block, cellIndex)}px` }}
      className={cn(
        'border border-border px-2 py-2 align-top wrap-break-word whitespace-pre-wrap @md:px-2.5 @lg:px-3',
        getCellTextAlignClass(cell),
        getCellTextColorClass(cell),
        getCellBackgroundColorClass(cell),
      )}
    >
      <PostInlineRenderer nodes={cell.content} {...cellI18n} />
    </td>
  );
}

export function PostTableBlock({
  block,
  className,
  clampEnabled = false,
  clampMaxHeight = DEFAULT_CLAMP_MAX_HEIGHT,
  i18nByBlockId,
  i18nLocale,
}: {
  block: TableBlock;
  className?: string;
  clampEnabled?: boolean;
  clampMaxHeight?: number;
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  i18nLocale?: PostI18nLocale | null;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  // 테이블의 열 개수 계산
  const columnCount =
    block.headers?.length ||
    block.rows[0]?.cells.length ||
    block.columnWidths?.length ||
    0;

  // 테이블과 셀의 크기 변화 감지하여 overflow 여부 판단
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el || !clampEnabled) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsOverflowing(false);
      return;
    }
    const checkOverflow = () => {
      setIsOverflowing(el.scrollHeight > clampMaxHeight);
    };
    checkOverflow();
    const resizeObserver = new ResizeObserver(() => {
      checkOverflow();
    });
    resizeObserver.observe(el);
    const table = el.querySelector('table');
    if (table) {
      resizeObserver.observe(table);
    }
    return () => {
      resizeObserver.disconnect();
    };
  }, [clampEnabled, clampMaxHeight, block, i18nByBlockId, i18nLocale]);

  // Clamp이 적용되어야 하는 상황은 clampEnabled가 true이면서 실제로 overflow가 발생하는 경우
  const shouldClamp = clampEnabled && isOverflowing;

  return (
    <figure className={cn('my-3', className)}>
      <div
        ref={wrapRef}
        className={cn('relative overflow-x-auto', {
          'overflow-y-hidden mask-[linear-gradient(to_bottom,black,black_35%,transparent)]':
            shouldClamp,
        })}
        style={
          shouldClamp
            ? {
                maxHeight: `${clampMaxHeight}px`,
              }
            : undefined
        }
      >
        <table
          className="min-w-full border-collapse border border-border text-sm @lg:min-w-120"
          style={{ width: 'max-content' }}
        >
          {/* 테이블의 컬럼 그룹 */}
          {columnCount > 0 ? (
            <colgroup>
              {Array.from({ length: columnCount }).map((_, index) => {
                const minWidth = getColumnMinWidth(block, index);
                return (
                  <col
                    key={index}
                    style={{
                      width:
                        typeof block.columnWidths?.[index] === 'number'
                          ? `${Math.max(block.columnWidths[index]!, MIN_COLUMN_WIDTH)}px`
                          : undefined,
                      minWidth: `${minWidth}px`,
                    }}
                  />
                );
              })}
            </colgroup>
          ) : null}

          {/* 테이블 헤더 */}
          {block.headers?.length ? (
            <thead>
              <tr>
                {block.headers.map((header, index) => (
                  <th
                    key={index}
                    colSpan={header.props?.colspan ?? 1}
                    rowSpan={header.props?.rowspan ?? 1}
                    style={{ minWidth: `${getColumnMinWidth(block, index)}px` }}
                    className={cn(
                      'border border-border px-2 py-2 align-top font-semibold wrap-break-word whitespace-pre-wrap @md:px-2.5 @lg:px-3',
                      getCellTextAlignClass(header),
                      getCellTextColorClass(header),
                      getCellBackgroundColorClass(header),
                    )}
                  >
                    <PostInlineRenderer nodes={header.content} />
                  </th>
                ))}
              </tr>
            </thead>
          ) : null}

          {/* 테이블 본문 */}
          <tbody>
            {block.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.cells.map((cell, cellIndex) => (
                  <TableBodyCell
                    key={cellIndex}
                    block={block}
                    cell={cell}
                    cellIndex={cellIndex}
                    rowIndex={rowIndex}
                    i18nByBlockId={i18nByBlockId}
                    i18nLocale={i18nLocale}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 테이블 캡션 */}
      {block.caption?.length ? (
        <figcaption className="mt-2 text-center text-sm text-muted-foreground">
          <PostInlineRenderer nodes={block.caption} />
        </figcaption>
      ) : null}
    </figure>
  );
}
