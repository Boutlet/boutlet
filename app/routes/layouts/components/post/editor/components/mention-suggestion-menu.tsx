import type { SuggestionMenuProps } from '@crispy43/blocknote-react';
import { motion, useReducedMotion } from 'motion/react';

import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';

import type { MentionSuggestionItem } from '../types/post-editor.types';

function MotionShell({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 4 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="min-w-72 overflow-hidden rounded-lg border border-(--bn-colors-border) bg-(--bn-colors-menu-background) shadow-lg"
    >
      {children}
    </motion.div>
  );
}

function getAvatarUrl(
  avatar?: {
    renderCache?: {
      derivatives?: {
        lg?: { url?: string | null } | null;
        md?: { url?: string | null } | null;
        sm?: { url?: string | null } | null;
      } | null;
      original?: { url?: string | null } | null;
    } | null;
  } | null,
) {
  return (
    avatar?.renderCache?.derivatives?.sm?.url ||
    avatar?.renderCache?.derivatives?.md?.url ||
    avatar?.renderCache?.derivatives?.lg?.url ||
    avatar?.renderCache?.original?.url ||
    undefined
  );
}

export function MentionSuggestionMenu(props: SuggestionMenuProps<MentionSuggestionItem>) {
  const { items, selectedIndex, onItemClick } = props;

  if (!items.length) return null;

  return (
    <MotionShell>
      <div>
        {items.map((item, idx) => {
          const focused = idx === selectedIndex;
          const user = item.user;
          const avatarUrl = getAvatarUrl(user.currentAvatar);

          return (
            <button
              key={item.key ?? `${user.id}-${idx}`}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onItemClick(item);
              }}
              className={[
                'flex w-full items-center gap-2 px-3 py-2 text-left',
                focused ? 'bg-(--bn-colors-selected-background)' : '',
              ].join(' ')}
            >
              <div className="flex size-8 items-center justify-center overflow-hidden rounded-lg bg-(--bn-colors-disabled-background)">
                {avatarUrl ? (
                  <Avatar
                    src={avatarUrl}
                    fallback={
                      user.currentAvatar?.blurhash ? (
                        <AvatarBlurhash hash={user.currentAvatar.blurhash} />
                      ) : (
                        <DefaultProfileAvatar handle={user.handle} />
                      )
                    }
                    className="size-8 rounded-lg"
                  />
                ) : (
                  <DefaultProfileAvatar handle={user.handle} className="rounded-lg" />
                )}
              </div>

              <div className="min-w-0">
                <div className="truncate pb-0.5 text-sm leading-none font-semibold text-(--bn-colors-menu-text)">
                  {user.displayName}
                </div>
                <div className="mt-0.5 truncate pb-0.5 text-xs leading-none text-(--bn-colors-disabled-text)">
                  @{user.handle}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </MotionShell>
  );
}
