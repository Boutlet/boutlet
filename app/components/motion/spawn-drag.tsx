import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

type KeyLike = React.Key;

type Props<T> = {
  items: readonly T[];
  /** 반드시 안정적인 key (id/hash/number 등) */
  getKey: (item: T) => KeyLike;

  /** 실제 카드 렌더 */
  renderItem: (args: {
    item: T;
    index: number;
    isNew: boolean;
    isDraggingRef: React.MutableRefObject<boolean>;
  }) => React.ReactNode;

  className?: string;
  listClassName?: string;

  /** 기본값: flex gap-3 */
  gapClassName?: string;

  /** 드래그 제어 */
  dragElastic?: number;
  dragPower?: number;
  dragTimeConstant?: number;

  /** layout 밀림 스프링 */
  layoutStiffness?: number;
  layoutDamping?: number;

  /** 새 아이템 spawn 모션 */
  spawnInitial?: { opacity?: number; scale?: number; y?: number; x?: number };
  spawnTransition?: { type?: 'spring'; stiffness?: number; damping?: number };

  /** exit 모션(선택) */
  exit?: any;
};

export function SpawnDrag<T>({
  items,
  getKey,
  renderItem,
  className,
  listClassName,
  gapClassName = 'gap-3',

  dragElastic = 0.15,
  dragPower = 0.15,
  dragTimeConstant = 280,

  layoutStiffness = 420,
  layoutDamping = 32,

  spawnInitial = { opacity: 0, scale: 0.85, y: -10 },
  spawnTransition = { type: 'spring', stiffness: 480, damping: 28 },

  exit = { opacity: 0, scale: 0.95, y: 6, transition: { duration: 0.18 } },
}: Props<T>) {
  const draggingRef = useRef(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [constraints, setConstraints] = useState({ left: 0, right: 0 });

  // drag 제약 계산
  useEffect(() => {
    if (!containerRef.current || !listRef.current) return;

    const measure = () => {
      const cw = containerRef.current!.clientWidth;
      const sw = listRef.current!.scrollWidth;
      const max = Math.max(0, sw - cw);
      setConstraints({ left: -max, right: 0 });
    };

    measure();
    const ro1 = new ResizeObserver(measure);
    const ro2 = new ResizeObserver(measure);
    ro1.observe(containerRef.current);
    ro2.observe(listRef.current);
    return () => {
      ro1.disconnect();
      ro2.disconnect();
    };
  }, []);

  // "이번 렌더에서 새로 추가된 아이템" 판별
  const prevKeysRef = useRef<Set<KeyLike>>(new Set());
  const keys = useMemo(() => items.map(getKey), [items, getKey]);

  const newKeySet = useMemo(() => {
    const prev = prevKeysRef.current;
    const curr = new Set(keys);
    const added = new Set<KeyLike>();
    for (const k of curr) if (!prev.has(k)) added.add(k);
    return added;
  }, [keys]);

  useEffect(() => {
    prevKeysRef.current = new Set(keys);
  }, [keys]);

  return (
    <div
      ref={containerRef}
      className={['relative w-full overflow-hidden px-1 py-2 select-none', className]
        .filter(Boolean)
        .join(' ')}
    >
      <motion.ul
        ref={listRef}
        className={['flex', gapClassName, listClassName].filter(Boolean).join(' ')}
        drag="x"
        dragConstraints={constraints}
        dragElastic={dragElastic}
        dragTransition={{ power: dragPower, timeConstant: dragTimeConstant }}
        onDragStart={() => {
          draggingRef.current = true;
        }}
        onDragEnd={() => {
          // 클릭 방지용 (현재 코드와 동일 패턴)
          setTimeout(() => {
            draggingRef.current = false;
          }, 0);
        }}
        layout
        transition={{
          layout: { type: 'spring', stiffness: layoutStiffness, damping: layoutDamping },
        }}
      >
        <AnimatePresence initial={false}>
          {items.map((item, index) => {
            const key = getKey(item);
            const isNew = newKeySet.has(key);

            return (
              <motion.li
                key={key}
                className="list-none"
                layout
                exit={exit}
                // "아이템이 새로 들어온 순간"에만 spawn
                initial={isNew ? spawnInitial : false}
                animate={
                  isNew
                    ? { opacity: 1, scale: 1, x: 0, y: 0, transition: spawnTransition }
                    : undefined
                }
              >
                {renderItem({ item, index, isNew, isDraggingRef: draggingRef })}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </motion.ul>
    </div>
  );
}
