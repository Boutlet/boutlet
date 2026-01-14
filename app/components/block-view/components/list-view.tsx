import { Checkbox } from '~/components/ui/checkbox';
import type { ListBlock, SocialBlock } from '~/lib/social-note/types/social-block';
import { cn } from '~/lib/utils';

import { renderInline } from './inline-view';

export const List = ({
  block,
  depth = 0,
  sublists,
  className,
}: {
  block: ListBlock & SocialBlock;
  depth?: number;
  sublists?: ListBlock[];
  className?: string;
}) => {
  const kind = block.kind ?? (block.ordered ? 'ordered' : 'bullet');
  const Wrapper = kind === 'ordered' ? 'ol' : 'ul';
  const isOnlyChecklists = sublists?.every((lst) => lst.kind === 'check') ?? false;
  const wrapperClass = cn(
    'my-2 space-y-1',
    // 들여쓰기 (depth 증가할수록)
    { 'ml-6': depth > 0 },
    { 'ml-12': depth > 0 && isOnlyChecklists },
    { 'ml-6': depth <= 0 },
    // marker 스타일
    kind === 'ordered' ? 'list-decimal' : kind === 'bullet' ? 'list-disc' : 'list-none',
    'list-outside marker:text-muted-foreground',
  );
  const start = kind === 'ordered' ? (block.start ?? 1) : undefined;
  return (
    <Wrapper className={cn(wrapperClass, className)} start={start as any}>
      {block.items.map((it, idx) => (
        <li
          key={idx}
          className={cn('relative leading-7', {
            'right-6': kind === 'check',
            // ? 리스트는 textAlign 스타일 적용 안함
            // 'text-left': block.style?.textAlign === 'left',
            // 'text-center': block.style?.textAlign === 'center',
            // 'text-right': block.style?.textAlign === 'right',
          })}
        >
          {kind === 'check' ? (
            <label className="flex items-center gap-2">
              <Checkbox checked={!!it.checked} readOnly />
              <span className={cn(!!it.checked && 'line-through opacity-70')}>
                {renderInline(it.children)}
              </span>
            </label>
          ) : (
            <span>{renderInline(it.children)}</span>
          )}
          {/* 하위 리스트 재귀 */}
          {it.sublists?.length ? (
            <div className="mt-1">
              {it.sublists.map((sub, subIdx) => (
                <List key={subIdx} block={sub} depth={depth + 1} sublists={it.sublists} />
              ))}
            </div>
          ) : null}
        </li>
      ))}
    </Wrapper>
  );
};
