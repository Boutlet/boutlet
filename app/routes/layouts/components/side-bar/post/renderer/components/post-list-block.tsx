import type { ListBlock, ListItem } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';

import { PostInlineRenderer } from './post-inline-renderer';

function ListItems({
  items,
  kind,
  depth = 0,
}: {
  items: ListItem[];
  kind: ListBlock['kind'];
  depth?: number;
}) {
  const Wrapper = kind === 'ordered' ? 'ol' : 'ul';

  return (
    <Wrapper
      className={cn(
        'space-y-1 text-foreground/90',
        depth > 0 ? 'ml-6' : 'ml-6',
        kind === 'ordered'
          ? 'list-decimal'
          : kind === 'bullet'
            ? 'list-disc'
            : 'list-none',
      )}
    >
      {items.map((item) => (
        <li key={item.id} className="leading-7">
          {kind === 'check' ? (
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={!!item.checked} readOnly className="mt-1" />
              <span className={cn(item.checked && 'line-through opacity-70')}>
                <PostInlineRenderer nodes={item.content} />
              </span>
            </label>
          ) : (
            <span>
              <PostInlineRenderer nodes={item.content} />
            </span>
          )}

          {item.children?.length ? (
            <div className="mt-1">
              <ListItems items={item.children} kind={kind} depth={depth + 1} />
            </div>
          ) : null}
        </li>
      ))}
    </Wrapper>
  );
}

export function PostListBlock({
  block,
  className,
}: {
  block: ListBlock;
  className?: string;
}) {
  return (
    <div className={cn('my-2', className)}>
      <ListItems items={block.items} kind={block.kind} />
    </div>
  );
}
