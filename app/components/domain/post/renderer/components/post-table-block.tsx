import { cn } from 'tailwind-variants';

import type { TableBlock, TableCell } from '~/common/types/post-blocks-v1.types';
import { useUiTranslation } from '~/lib/i18n';

import type {
  PostDocumentI18nByBlockId,
  PostI18nLocale,
} from '../types/post-renderer.types';
import {
  getContentBackgroundColor,
  getContentTextColor,
} from '../utils/post-content-colors';
import { useResolveInlineI18n } from '../utils/post-inline-i18n';
import { type PostBlockClip, PostBlockScrollArea } from './post-block-scroll-area';
import { PostInlineRenderer } from './post-inline-renderer';

const MIN_COLUMN_WIDTH = 80;

// 테이블 블록 렌더링 컴포넌트
function getColumnMinWidth(block: TableBlock, index: number) {
  const width = block.columnWidths?.[index];
  return typeof width === 'number' && Number.isFinite(width)
    ? Math.max(width, MIN_COLUMN_WIDTH)
    : MIN_COLUMN_WIDTH;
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

function TableBodyCell({
  block,
  cell,
  cellIndex,
  rowIndex,
  i18nByBlockId,
  i18nLocale,
  userPostsType,
}: {
  block: TableBlock;
  cell: TableCell;
  cellIndex: number;
  rowIndex: number;
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  i18nLocale?: PostI18nLocale | null;
  userPostsType?: 'link' | 'none';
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
        getContentTextColor(cell.props?.textColor),
        getContentBackgroundColor(cell.props?.backgroundColor),
      )}
    >
      <PostInlineRenderer
        nodes={cell.content}
        {...cellI18n}
        userPostsType={userPostsType}
      />
    </td>
  );
}

export function PostTableBlock({
  block,
  className,
  clip,
  measurement = false,
  userPostsType = 'link',
  i18nByBlockId,
  i18nLocale,
}: {
  block: TableBlock;
  className?: string;
  clip?: PostBlockClip;
  measurement?: boolean;
  userPostsType?: 'link' | 'none';
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  i18nLocale?: PostI18nLocale | null;
}) {
  const ui = useUiTranslation();
  // 테이블의 열 개수 계산
  const columnCount =
    block.headers?.length ||
    block.rows[0]?.cells.length ||
    block.columnWidths?.length ||
    0;

  return (
    <figure className={cn('my-3', className)}>
      <PostBlockScrollArea
        clip={clip}
        label={ui('posts.table_c3190')}
        measurement={measurement}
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
                          ? `${getColumnMinWidth(block, index)}px`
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
                    scope="col"
                    colSpan={header.props?.colspan ?? 1}
                    rowSpan={header.props?.rowspan ?? 1}
                    style={{ minWidth: `${getColumnMinWidth(block, index)}px` }}
                    className={cn(
                      'border border-border px-2 py-2 align-top font-semibold wrap-break-word whitespace-pre-wrap @md:px-2.5 @lg:px-3',
                      getCellTextAlignClass(header),
                      getContentTextColor(header.props?.textColor),
                      getContentBackgroundColor(header.props?.backgroundColor),
                    )}
                  >
                    <PostInlineRenderer
                      nodes={header.content}
                      userPostsType={userPostsType}
                    />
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
                    userPostsType={userPostsType}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </PostBlockScrollArea>

      {/* 테이블 캡션 */}
      {block.caption?.length ? (
        <figcaption className="mt-2 text-center text-sm text-muted-foreground">
          <PostInlineRenderer nodes={block.caption} userPostsType={userPostsType} />
        </figcaption>
      ) : null}
    </figure>
  );
}
