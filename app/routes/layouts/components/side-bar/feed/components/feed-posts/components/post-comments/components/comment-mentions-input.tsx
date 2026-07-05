import { motion, useReducedMotion } from 'motion/react';
import { type ComponentProps, type RefObject, useEffect } from 'react';
import { Mention, MentionsInput as ReactMentionsInput } from 'react-mentions';

import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';
import { useSideBarStore } from '~/stores/use-side-bar-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

interface Props extends Omit<ComponentProps<typeof ReactMentionsInput>, 'children'> {
  ref?: RefObject<HTMLDivElement>;
  containerClassName?: string;
  className?: string;
  data: ComponentProps<typeof Mention>['data'];
  mentionStyle?: ComponentProps<typeof Mention>['style'];
  displayTransform?: ComponentProps<typeof Mention>['displayTransform'];
  renderSuggestion?: ComponentProps<typeof Mention>['renderSuggestion'];
  useBodySuggestionsPortal?: boolean;
  requiresLogin?: boolean;
  loginPromptLabel?: string;
  onLoginPromptClick?: () => void;
}

export default function CommentMentionsInput({
  ref,
  containerClassName,
  className,
  style,
  customSuggestionsContainer,
  data,
  mentionStyle,
  displayTransform,
  renderSuggestion,
  suggestionsPortalHost,
  useBodySuggestionsPortal = false,
  requiresLogin = false,
  loginPromptLabel,
  onLoginPromptClick,
  value,
  placeholder,
  ...props
}: Props) {
  const { setLoginOpen } = useSideBarStore();
  const { setLoginOpen: setLoginOpenMenu } = useSideMenuStore();

  const showLoginPrompt = requiresLogin && !value;
  const handleLoginPromptClick =
    onLoginPromptClick ??
    (() => {
      setLoginOpen(true);
      setLoginOpenMenu(true);
    });

  const resolvedSuggestionsPortalHost =
    useBodySuggestionsPortal && typeof document !== 'undefined'
      ? document.body
      : suggestionsPortalHost;

  useEffect(() => {
    const root = ref?.current;
    if (!root) return;
    const textarea = root.querySelector('textarea') as HTMLTextAreaElement | null;
    const highlighter = root.querySelector(
      '[class*="highlighter"]',
    ) as HTMLDivElement | null;
    if (!textarea || !highlighter) return;
    const syncScroll = () => {
      highlighter.scrollTop = textarea.scrollTop;
      highlighter.scrollLeft = textarea.scrollLeft;
    };
    textarea.addEventListener('scroll', syncScroll, { passive: true });
    syncScroll();
    return () => {
      textarea.removeEventListener('scroll', syncScroll);
    };
  }, [ref]);

  return (
    <div ref={ref} className={cn('relative w-full', containerClassName)}>
      {showLoginPrompt && loginPromptLabel && (
        <Button
          type="button"
          variant="link"
          className="absolute top-0 left-0 z-10 h-auto justify-start px-0 py-0 text-left text-sm leading-6 font-normal whitespace-normal text-muted-foreground underline hover:text-muted-foreground hover:underline t:text-base d:no-underline"
          onClick={(e) => {
            e.stopPropagation();
            handleLoginPromptClick();
          }}
        >
          {loginPromptLabel}
        </Button>
      )}
      <ReactMentionsInput
        className={cn('w-full outline-none', className)}
        value={value}
        placeholder={showLoginPrompt ? '' : placeholder}
        style={{
          control: {
            minHeight: 36,
            overflow: 'visible',
            backgroundColor: 'transparent',
          },
          input: {
            zIndex: 1,
            padding: 0,
            margin: 0,
            border: 'none',
            outline: 'none',
            resize: 'none',
            fontSize: 16,
            lineHeight: '1.5rem',
            fontFamily: 'inherit',
            whiteSpace: 'pre-wrap',
            wordWrap: 'break-word',
            overflowY: 'auto',
            overflowX: 'hidden',
            color: 'transparent',
            caretColor: 'var(--foreground)',
            backgroundColor: 'transparent',
          },
          highlighter: {
            zIndex: 0,
            padding: 0,
            margin: 0,
            border: 'none',
            fontSize: 16,
            lineHeight: '1.5rem',
            fontFamily: 'inherit',
            whiteSpace: 'pre-wrap',
            wordWrap: 'break-word',
            overflow: 'hidden',
            color: 'var(--foreground)',
            backgroundColor: 'transparent',
          },
          suggestions: {
            backgroundColor: 'transparent',
            zIndex: resolvedSuggestionsPortalHost ? 60 : 10,
          },
          ...style,
        }}
        customSuggestionsContainer={
          customSuggestionsContainer ??
          ((children) => (
            <MentionsSuggestionsMotionShell>{children}</MentionsSuggestionsMotionShell>
          ))
        }
        suggestionsPortalHost={resolvedSuggestionsPortalHost}
        {...props}
      >
        <Mention
          trigger="@"
          data={data}
          markup="@{__id__}"
          displayTransform={displayTransform ?? ((id) => `@${id}`)}
          renderSuggestion={
            renderSuggestion ??
            ((suggestion, _search, _highlightedDisplay, _index, focused) => {
              return (
                <div
                  className={cn(
                    'flex items-center gap-2 px-3 py-2',
                    focused ? 'bg-accent' : '',
                  )}
                >
                  <Avatar
                    src={
                      ((suggestion as any).avatar?.renderCache as AvatarRenderCache)
                        ?.derivatives?.md?.url
                    }
                    fallback={
                      ((suggestion as any).avatar?.renderCache as AvatarRenderCache)
                        ?.original?.blurhash ? (
                        <AvatarBlurhash
                          hash={
                            ((suggestion as any).avatar?.renderCache as AvatarRenderCache)
                              ?.original?.blurhash
                          }
                        />
                      ) : (
                        <DefaultProfileAvatar handle={String(suggestion.id)} />
                      )
                    }
                    className="size-6 rounded-lg"
                  />
                  <div className="flex items-baseline gap-1.25">
                    <h6 className="text-sm font-semibold text-foreground">
                      {suggestion.display}
                    </h6>
                    {suggestion.id && (
                      <p className="text-sm text-muted-foreground">@{suggestion.id}</p>
                    )}
                  </div>
                </div>
              );
            })
          }
          style={{
            color: 'var(--brand)',
            ...mentionStyle,
          }}
        />
      </ReactMentionsInput>
    </div>
  );
}

function MentionsSuggestionsMotionShell({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      data-mention-suggestions-root="true"
      initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.95, y: 4 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="pointer-events-auto min-w-40 overflow-hidden rounded-lg border bg-background shadow-lg"
      style={{ transformOrigin: 'top left' }}
    >
      {children}
    </motion.div>
  );
}
