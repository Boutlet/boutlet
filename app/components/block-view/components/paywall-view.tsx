import { useEffect, useRef, useState } from 'react';
import { IoMdCheckmarkCircleOutline } from 'react-icons/io';

import { Button } from '~/components/ui/button';
import type {
  PaywallBlock,
  PaywallContentsByKey,
  SocialBlock,
  SocialStructure,
} from '~/lib/social-note/types/social-block';
import { cn } from '~/lib/utils';

import BlockView from '../block-view';

export function PaywallLockedCard({
  block,
  onPaywallPayment,
  className,
}: {
  block: PaywallBlock & SocialBlock;
  onPaywallPayment?: (args: { key: string; config: PaywallBlock['config'] }) => void;
  className?: string;
}) {
  const price = block.config?.price ?? '1';
  const token = block.config?.token ?? 'USDC';
  const network = block.config?.network ?? 'base';

  return (
    <div className={cn('my-4', className)}>
      <div className="relative overflow-hidden rounded-xl border border-border bg-card">
        {/* 상단 헤더 */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-6 items-center justify-center rounded-md bg-muted text-sm">
              🔒
            </span>
            <div className="flex flex-col">
              <div className="text-sm font-semibold text-foreground">유료 콘텐츠</div>
              <div className="text-xs text-muted-foreground">
                {price} {token} · {network}
              </div>
            </div>
          </div>

          <button
            type="button"
            className={cn(
              'rounded-lg px-3 py-2 text-sm font-semibold',
              'bg-foreground text-background hover:opacity-90',
            )}
            onClick={(e) => {
              e.stopPropagation();
              onPaywallPayment?.({ key: block.key, config: block.config });
            }}
          >
            결제하고 열람
          </button>
        </div>

        {/* body: preview 없이 "잠금 영역"만 표현 */}
        <div className="relative px-4 py-4">
          {/* 흐릿한 더미 라인(내용이 있는 느낌만) */}
          <div className="space-y-2">
            <div className="h-3 w-[92%] rounded bg-muted" />
            <div className="h-3 w-[86%] rounded bg-muted" />
            <div className="h-3 w-[78%] rounded bg-muted" />
            <div className="h-3 w-[90%] rounded bg-muted" />
            <div className="h-3 w-[70%] rounded bg-muted" />
          </div>

          {/* blur/gradient overlay */}
          <div className="pointer-events-none absolute inset-0">
            {/* 아래로 갈수록 더 가려지게 */}
            <div className="absolute inset-0 backdrop-blur-[2px]" />
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-card/60 to-card" />
          </div>

          {/* 하단 안내 */}
          <div className="relative mt-4 rounded-lg border border-dashed border-border bg-background/50 p-3 text-xs text-muted-foreground">
            결제 완료 후 즉시 열람 가능합니다.
          </div>
        </div>
      </div>
    </div>
  );
}

export function PaywallUnlockedView({
  structure,
  onFullscreen,
  imageMaxH,
  paywallContentsByKey,
  hasPaywallAccess,
  onPaywallPayment,
  showPaidMark = true,
  className,
  paidClassName,
}: {
  structure: SocialStructure;
  onFullscreen: (url: string) => void;
  imageMaxH?: number;
  paywallContentsByKey?: PaywallContentsByKey;
  hasPaywallAccess?: (key: string) => boolean;
  onPaywallPayment?: (args: { key: string; config: PaywallBlock['config'] }) => void;
  showPaidMark?: boolean;
  className?: string;
  paidClassName?: string;
}) {
  const [highlight, setHighlight] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  // 모바일: 체크 눌러 하이라이트 켠 뒤, 바깥 탭하면 해제
  useEffect(() => {
    if (!highlight) return;
    const onDown = (e: PointerEvent) => {
      const el = rootRef.current;
      if (!el) return;
      if (el.contains(e.target as Node)) return;
      setHighlight(false);
    };
    window.addEventListener('pointerdown', onDown, { capture: true });
    return () =>
      window.removeEventListener('pointerdown', onDown, { capture: true } as any);
  }, [highlight]);

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      {showPaidMark && (
        <Button
          variant="ghost"
          size="icon-xs-tight"
          className={cn('absolute top-0 right-0 z-10 hover:bg-primary/7', paidClassName)}
          onMouseEnter={() => setHighlight(true)} // 데스크탑 hover
          onMouseLeave={() => setHighlight(false)} // 데스크탑 hover out
          onClick={(e) => {
            // 모바일 탭 토글
            e.stopPropagation();
            setHighlight((v) => !v);
          }}
        >
          <IoMdCheckmarkCircleOutline className="size-4 text-primary/70" />
        </Button>
      )}
      <div
        className={cn({
          'relative before:absolute before:h-full before:w-full before:rounded-xl before:border before:border-dashed before:border-primary/60':
            highlight,
        })}
      >
        {structure.blocks.map((b: any, i) => (
          <BlockView
            key={i}
            block={b}
            onFullscreen={onFullscreen}
            imageMaxH={imageMaxH}
            paywallContentsByKey={paywallContentsByKey}
            hasPaywallAccess={hasPaywallAccess}
            onPaywallPayment={onPaywallPayment}
          />
        ))}
      </div>
    </div>
  );
}
