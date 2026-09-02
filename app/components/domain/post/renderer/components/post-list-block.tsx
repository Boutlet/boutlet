import { cn } from 'tailwind-variants';

import type { ListBlock, ListItem } from '~/common/types/post-blocks-v1.types';

import type {
  PostDocumentI18nByBlockId,
  PostI18nLocale,
} from '../types/post-renderer.types';
import { useResolveInlineI18n } from '../utils/post-inline-i18n';
import { PostInlineRenderer } from './post-inline-renderer';

function ListItemRow({
  item,
  kind,
  blockId,
  i18nByBlockId,
  i18nLocale,
  depth,
}: {
  item: ListItem;
  kind: ListBlock['kind'];
  blockId: string;
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  i18nLocale?: PostI18nLocale | null;
  depth: number;
}) {
  const itemI18n = useResolveInlineI18n({
    i18nByBlockId,
    blockId,
    key: `item:${item.id}`,
    locale: i18nLocale,
    sourceNodes: item.content,
  });

  return (
    <li className="leading-7">
      {kind === 'check' ? (
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={!!item.checked} readOnly className="mt-1" />
          <span className={cn(item.checked && 'line-through opacity-70')}>
            <PostInlineRenderer nodes={item.content} {...itemI18n} />
          </span>
        </label>
      ) : (
        <span>
          <PostInlineRenderer nodes={item.content} {...itemI18n} />
        </span>
      )}

      {item.children?.length ? (
        <div className="mt-1">
          <ListItems
            items={item.children}
            kind={kind}
            blockId={blockId}
            i18nByBlockId={i18nByBlockId}
            i18nLocale={i18nLocale}
            depth={depth + 1}
          />
        </div>
      ) : null}
    </li>
  );
}

function ListItems({
  items,
  kind,
  blockId,
  i18nByBlockId,
  i18nLocale,
  depth = 0,
}: {
  items: ListItem[];
  kind: ListBlock['kind'];
  blockId: string;
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  i18nLocale?: PostI18nLocale | null;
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
        <ListItemRow
          key={item.id}
          item={item}
          kind={kind}
          blockId={blockId}
          i18nByBlockId={i18nByBlockId}
          i18nLocale={i18nLocale}
          depth={depth}
        />
      ))}
    </Wrapper>
  );
}

export function PostListBlock({
  block,
  className,
  i18nByBlockId,
  i18nLocale,
}: {
  block: ListBlock;
  className?: string;
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  i18nLocale?: PostI18nLocale | null;
}) {
  return (
    <div className={cn('my-2', className)}>
      <ListItems
        items={block.items}
        kind={block.kind}
        blockId={block.id}
        i18nByBlockId={i18nByBlockId}
        i18nLocale={i18nLocale}
      />
    </div>
  );
}
