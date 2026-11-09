import { useCallback, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router';

import { CurationIcon } from '~/components/icons';
import { AnimatedCount } from '~/components/ui/animated/animated-count/animated-count';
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
import { useNativeMobileOverlayGate } from '~/hooks/use-native-mobile-overlay-gate';

import { postActionClassName } from '../post-item/components/post-reaction-button';
import { curationCopy } from './curation-copy';
const subscribe = (notify: () => void) => {
  const m = window.matchMedia('(max-width: 799px)');
  m.addEventListener('change', notify);
  return () => m.removeEventListener('change', notify);
};
const snapshot = () => window.matchMedia('(max-width: 799px)').matches;
export function PostCurationMenu({
  postId,
  count = 0,
  language,
}: {
  postId: string;
  count?: number;
  language: string;
}) {
  const copy = curationCopy(language);
  const [open, setOpen] = useState(false);
  const mobile = useSyncExternalStore(subscribe, snapshot, () => false);
  const close = useCallback(() => setOpen(false), []);
  const gate = useNativeMobileOverlayGate(open, close, mobile);
  const trigger = (
    <button type="button" aria-label={copy.title} data-no-post-open>
      <CurationIcon />
      <AnimatedCount
        value={Math.max(0, count)}
        formatValue={(value) => value.toLocaleString(language)}
        hideZero
        aria-hidden="true"
      />
    </button>
  );
  const path = `/posts/${encodeURIComponent(postId)}/curation`;
  const body = (
    <div className="flex flex-col gap-2" data-no-post-open>
      {[
        {
          title: copy.support,
          description: copy.supportHint,
          hash: 'support',
          icon: <CurationIcon />,
        },
        {
          title: copy.revenue,
          description: copy.revenueHint,
          hash: 'revenue',
          icon: <CurationIcon variant="revenue" />,
        },
      ].map((item) => (
        <Link
          key={item.hash}
          to={`${path}#${item.hash}`}
          onClick={close}
          className="flex items-start gap-3 rounded-xl p-3 hover:bg-muted focus-visible:outline focus-visible:outline-brand-border"
        >
          <span className="mt-0.5 text-brand-text">{item.icon}</span>
          <span>
            <span className="block font-semibold">{item.title}</span>
            <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
              {item.description}
            </span>
          </span>
        </Link>
      ))}
      <Link
        to={path}
        onClick={close}
        className="flex items-center justify-between border-t border-border-subtle px-3 pt-3 text-sm font-medium text-brand-text"
      >
        {copy.details}
        <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
  if (mobile)
    return (
      <Drawer
        open={gate.open}
        onOpenChange={setOpen}
        onOpenChangeComplete={gate.onOpenChangeComplete}
        swipeDirection="down"
      >
        <DrawerTrigger
          appearance="ghost"
          tone="neutral"
          size="sm"
          className={postActionClassName}
          render={trigger}
        />
        <DrawerPanel
          closeButtonProps={{ label: copy.close }}
          className="pb-[env(safe-area-inset-bottom)]"
        >
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>{copy.title}</DrawerTitle>
            </DrawerHeader>
            <div className="px-5 py-4">{body}</div>
          </DrawerContent>
        </DrawerPanel>
      </Drawer>
    );
  return (
    <Popover
      open={gate.open}
      onOpenChange={setOpen}
      onOpenChangeComplete={gate.onOpenChangeComplete}
    >
      <PopoverTrigger
        appearance="ghost"
        tone="neutral"
        size="sm"
        className={postActionClassName}
        render={trigger}
      />
      <PopoverContent
        side="bottom"
        align="end"
        arrow={null}
        positionerProps={{ collisionPadding: 12 }}
        className="w-88 max-w-[calc(100vw-24px)] gap-3 p-4"
        initialFocus={(interaction) => interaction === 'keyboard'}
      >
        <PopoverTitle className="pr-8 font-semibold">{copy.title}</PopoverTitle>
        <PopoverCloseButton label={copy.close} />
        {body}
      </PopoverContent>
    </Popover>
  );
}
