import { cn, tv } from 'tailwind-variants';

import type { ListBlock, ListItem } from '~/common/types/post-blocks-v1.types';
import { Checkbox } from '~/components/ui/primitives/checkbox';

import type {
  PostDocumentI18nByBlockId,
  PostI18nLocale,
} from '../types/post-renderer.types';
import { useResolveInlineI18n } from '../utils/post-inline-i18n';
import { PostInlineRenderer } from './post-inline-renderer';

const listVariants = tv({
  base: 'text-foreground',
  variants: {
    kind: {
      bullet: 'list-disc pl-6',
      ordered: 'list-decimal pl-6',
      check: 'list-none pl-0',
    },
    tight: { true: 'space-y-1', false: 'space-y-2' },
  },
  defaultVariants: { tight: false },
});

type ListContentOptions = {
  blockId: string;
  kind: ListBlock['kind'];
  tight?: boolean;
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  i18nLocale?: PostI18nLocale | null;
  userPostsType?: 'link' | 'none';
};

function ListItemRow({ item, ...options }: ListContentOptions & { item: ListItem }) {
  const itemI18n = useResolveInlineI18n({
    i18nByBlockId: options.i18nByBlockId,
    blockId: options.blockId,
    key: `item:${item.id}`,
    locale: options.i18nLocale,
    sourceNodes: item.content,
  });
  const content = (
    <PostInlineRenderer
      nodes={item.content}
      {...itemI18n}
      userPostsType={options.userPostsType}
    />
  );

  return (
    <li className="min-w-0 leading-relaxed wrap-break-word">
      {options.kind === 'check' ? (
        <label className="flex items-start gap-2.5">
          <Checkbox
            checked={!!item.checked}
            readOnly
            size="sm"
            tabIndex={-1}
            className="mt-1 shrink-0"
          />
          <span
            className={cn(
              'min-w-0',
              item.checked && 'text-muted-foreground line-through',
            )}
          >
            {content}
          </span>
        </label>
      ) : (
        content
      )}
      {!!item.children?.length && (
        <div className={cn('mt-1', options.kind === 'check' && 'ml-6.5')}>
          <ListItems items={item.children} {...options} />
        </div>
      )}
    </li>
  );
}

function ListItems({
  items,
  start,
  ...options
}: ListContentOptions & { items: ListItem[]; start?: number }) {
  const Wrapper = options.kind === 'ordered' ? 'ol' : 'ul';
  return (
    <Wrapper
      start={options.kind === 'ordered' ? start : undefined}
      className={listVariants({ kind: options.kind, tight: options.tight })}
    >
      {items.map((item) => (
        <ListItemRow key={item.id} item={item} {...options} />
      ))}
    </Wrapper>
  );
}

export function PostListBlock({
  block,
  className,
  i18nByBlockId,
  i18nLocale,
  userPostsType = 'link',
}: {
  block: ListBlock;
  className?: string;
  i18nByBlockId?: PostDocumentI18nByBlockId | null;
  i18nLocale?: PostI18nLocale | null;
  userPostsType?: 'link' | 'none';
}) {
  return (
    <div className={cn('my-2', className)}>
      <ListItems
        items={block.items}
        kind={block.kind}
        start={block.start}
        tight={block.tight}
        blockId={block.id}
        i18nByBlockId={i18nByBlockId}
        i18nLocale={i18nLocale}
        userPostsType={userPostsType}
      />
    </div>
  );
}
