import type { TableBlock, TableCell } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';

import { PostInlineRenderer } from './post-inline-renderer';

const MIN_COLUMN_WIDTH = 80;

function getColumnMinWidth(block: TableBlock, index: number) {
  const width = block.columnWidths?.[index];
  return typeof width === 'number' ? Math.max(width, MIN_COLUMN_WIDTH) : MIN_COLUMN_WIDTH;
}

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

export function PostTableBlock({
  block,
  className,
}: {
  block: TableBlock;
  className?: string;
}) {
  const columnCount =
    block.headers?.length ||
    block.rows[0]?.cells.length ||
    block.columnWidths?.length ||
    0;

  return (
    <figure className={cn('my-3 overflow-x-auto', className)}>
      <table
        className="min-w-full border-collapse border border-border text-sm @lg:min-w-120"
        style={{
          width: 'max-content',
        }}
      >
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

        <tbody>
          {block.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.cells.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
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
                  <PostInlineRenderer nodes={cell.content} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {block.caption?.length ? (
        <figcaption className="mt-2 text-center text-sm text-muted-foreground">
          <PostInlineRenderer nodes={block.caption} />
        </figcaption>
      ) : null}
    </figure>
  );
}
