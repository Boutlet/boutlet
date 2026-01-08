import type { SuggestionMenuProps } from '@blocknote/react';
import { motion, useReducedMotion } from 'motion/react';
import { CgProfile } from 'react-icons/cg';

import type { MentionCandidate } from '../feed-note';

export type MentionItem = {
  key?: string;
  title: string;
  onItemClick: () => void;
  // 우리가 추가로 넣을 데이터
  user: MentionCandidate;
};

function MentionsSuggestionsMotionShell({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.95, y: 4 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="min-w-64 overflow-hidden rounded-lg border bg-background shadow-lg"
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
      <div className="py-1">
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
                focused ? 'bg-accent/50' : '',
              ].join(' ')}
            >
              <div className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-muted">
                {u.avatar?.largeUrl ? (
                  <img
                    src={u.avatar.largeUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <CgProfile className="text-muted-foreground/90" />
                )}
              </div>

              <div className="flex items-baseline gap-1.5">
                <div className="text-sm font-semibold text-foreground/90">
                  {u.display}
                </div>
                <div className="text-xs text-muted-foreground">@{u.id}</div>
              </div>
            </button>
          );
        })}
      </div>
    </MentionsSuggestionsMotionShell>
  );
}
