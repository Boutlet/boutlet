import type { TableBlock } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';

import { PostInlineRenderer } from './post-inline-renderer';

export function PostTableBlock({
  block,
  className,
}: {
  block: TableBlock;
  className?: string;
}) {
  return (
    <figure className={cn('my-4 overflow-x-auto', className)}>
      <table className="w-full border-collapse text-sm">
        {block.headers?.length ? (
          <thead>
            <tr className="border-b">
              {block.headers.map((header, index) => (
                <th key={index} className="px-3 py-2 text-left font-semibold">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {block.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b last:border-b-0">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-3 py-2 align-top">
                  {cell}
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
