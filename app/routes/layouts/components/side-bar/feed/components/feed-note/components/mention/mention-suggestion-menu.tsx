import type { SuggestionMenuProps } from '@blocknote/react';
import { motion, useReducedMotion } from 'motion/react';
import { CgProfile } from 'react-icons/cg';

import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';

import type { MentionItem } from '../../hooks/use-mention-get-items';

function MentionsSuggestionsMotionShell({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.95, y: 4 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="min-w-64 overflow-hidden rounded-lg border border-(--bn-colors-border) bg-(--bn-colors-menu-background) shadow-lg dark:shadow-none"
      style={{ transformOrigin: 'top left' }}
    >
      {children}
    </motion.div>
  );
}

export function MentionSuggestionMenu(props: SuggestionMenuProps<MentionItem>) {
  const { items, selectedIndex, onItemClick } = props;

  if (!items.length) return null;

  return (
    <MentionsSuggestionsMotionShell>
      <div>
        {items.map((item, idx) => {
          const focused = idx === selectedIndex;
          const u = item.user;

          return (
            <button
              key={item.key ?? `${u.id}-${idx}`}
              type="button"
              onMouseDown={(e) => {
                // ✅ 에디터 포커스 유지 (필수)
                e.preventDefault();
                onItemClick(item);
              }}
              className={[
                'flex w-full items-center gap-2 px-3 py-2 text-left',
                focused ? 'bg-(--bn-colors-selected-background)' : '',
              ].join(' ')}
            >
              <div className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-(--bn-colors-disabled-background)">
                {u.avatar?.largeUrl ? (
                  <Avatar
                    src={u.avatar?.largeUrl}
                    fallback={
                      u.avatar?.blurhash ? (
                        <AvatarBlurhash hash={u.avatar.blurhash} />
                      ) : (
                        <CgProfile className="text-(--bn-colors-disabled-text)" />
                      )
                    }
                    className="size-6"
                  />
                ) : (
                  <CgProfile className="text-(--bn-colors-disabled-text)" />
                )}
              </div>

              <div className="flex items-baseline gap-1.5">
                <div className="text-sm font-semibold text-(--bn-colors-menu-text)">
                  {u.display}
                </div>
                <div className="text-sm text-(--bn-colors-disabled-text)">@{u.id}</div>
              </div>
            </button>
          );
        })}
      </div>
    </MentionsSuggestionsMotionShell>
  );
}
