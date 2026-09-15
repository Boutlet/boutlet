import type { ReactionKind } from '@prisma/client';
import {
  createContext,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerPanel,
  DrawerTitle,
  DrawerTrigger,
} from '~/components/ui/primitives/drawer';
import {
  Popover,
  PopoverCloseButton,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import { TooltipProvider } from '~/components/ui/primitives/tooltip';
import type { ReactionSummary } from '~/lib/posts/reactions/reaction-summary';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import { PostReactionButton } from './post-reaction-button';
import { ReactionPicker } from './reaction-picker';
import { ReactionSummaryChips } from './reaction-summary-chips';

const MenuContext = createContext<{
  active: string | null;
  setActive: React.Dispatch<React.SetStateAction<string | null>>;
  mobile: boolean;
} | null>(null);
const media = '(max-width: 799px)';
const subscribeMobile = (listener: () => void) => {
  const query = window.matchMedia(media);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};
const mobileSnapshot = () => window.matchMedia(media).matches;
const serverSnapshot = () => false;

export function PostReactionMenuProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<string | null>(null);
  const mobile = useSyncExternalStore(subscribeMobile, mobileSnapshot, serverSnapshot);
  return (
    <MenuContext.Provider value={{ active, setActive, mobile }}>
      {children}
    </MenuContext.Provider>
  );
}

type Props = {
  postId: string;
  summary: ReactionSummary;
  language: string;
  loggedIn: boolean;
  error?: string | null;
  isRefreshing?: boolean;
  onToggle: (kind: ReactionKind) => void;
  onOpen: () => void;
};

export function PostReactionMenu({
  postId,
  summary,
  language,
  loggedIn,
  error,
  isRefreshing,
  onToggle,
  onOpen,
}: Props) {
  const context = useContext(MenuContext);
  if (!context) throw new Error('PostReactionMenu requires PostReactionMenuProvider');
  const { active, setActive, mobile } = context;
  const open = active === postId;
  const trigger = useRef<HTMLButtonElement>(null);
  const [loginNotice, setLoginNotice] = useState(false);
  const close = useCallback(
    () => setActive((current) => (current === postId ? null : current)),
    [postId, setActive],
  );
  useEffect(() => close, [close]);
  useEffect(() => {
    if (!open || mobile || !trigger.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) close();
    });
    observer.observe(trigger.current);
    return () => observer.disconnect();
  }, [open, mobile, close]);
  const changeOpen = (next: boolean) => {
    if (next) {
      setActive(postId);
      setLoginNotice(false);
      onOpen();
    } else close();
  };
  const dismissOnEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };
  const toggle = (kind: ReactionKind) => {
    if (!loggedIn) {
      setLoginNotice(true);
      close();
      openLoginDialog();
      return;
    }
    onToggle(kind);
  };
  const button = (
    <PostReactionButton ref={trigger} summary={summary} language={language} />
  );
  const title = (
    <>
      반응{' '}
      <span className="font-normal text-muted-foreground tabular-nums">
        {summary.total.toLocaleString(language)}
      </span>
    </>
  );
  const content = (
    <ReactionMenuBody
      summary={summary}
      language={language}
      onToggle={toggle}
      error={error}
      loginNotice={loginNotice}
      isRefreshing={isRefreshing}
    />
  );
  if (mobile)
    return (
      <Drawer open={open} onOpenChange={changeOpen} swipeDirection="down">
        <DrawerTrigger appearance="ghost" tone="neutral" size="sm" render={button} />
        <DrawerPanel
          className="pb-[env(safe-area-inset-bottom)] focus-visible:ring-0"
          onKeyDownCapture={dismissOnEscape}
          closeButtonProps={{ label: '반응 창 닫기' }}
        >
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>{title}</DrawerTitle>
            </DrawerHeader>
            <div className="mx-auto w-full max-w-75 px-5 pt-4 pb-5">{content}</div>
          </DrawerContent>
        </DrawerPanel>
      </Drawer>
    );
  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger appearance="ghost" tone="neutral" size="sm" render={button} />
      <PopoverContent
        side="top"
        align="start"
        arrow={null}
        positionerProps={{ collisionPadding: 12 }}
        className="max-h-(--available-height) w-60 gap-3 overflow-y-auto p-4 focus-visible:ring-0"
        onKeyDownCapture={dismissOnEscape}
        initialFocus={(interaction) => interaction === 'keyboard'}
      >
        <PopoverTitle className="pr-8 text-sm font-semibold">{title}</PopoverTitle>
        <PopoverCloseButton label="반응 창 닫기" />
        {content}
      </PopoverContent>
    </Popover>
  );
}

export function ReactionMenuBody({
  summary,
  language,
  onToggle,
  error,
  loginNotice,
  isRefreshing,
}: {
  summary: ReactionSummary;
  language: string;
  onToggle: (kind: ReactionKind) => void;
  error?: string | null;
  loginNotice?: boolean;
  isRefreshing?: boolean;
}) {
  return (
    <TooltipProvider delay={450}>
      <div className="space-y-3">
        <ReactionSummaryChips summary={summary} language={language} onToggle={onToggle} />
        <div className="space-y-2 border-t border-border-subtle pt-3">
          <p className="text-xs text-muted-foreground">반응 선택</p>
          <ReactionPicker selected={summary.myKinds} onToggle={onToggle} />
        </div>
        {/* <p className="text-center text-[11px] text-muted-foreground">
          여러 반응을 선택할 수 있어요
        </p> */}
        {loginNotice && (
          <p
            role="status"
            className="rounded-lg bg-neutral-soft p-2.5 text-xs text-foreground"
          >
            리액션을 남기려면 로그인이 필요해요.
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs text-danger-text">
            {error}
          </p>
        )}
        {isRefreshing && (
          <span role="status" className="sr-only">
            반응을 확인하고 있습니다.
          </span>
        )}
      </div>
    </TooltipProvider>
  );
}
