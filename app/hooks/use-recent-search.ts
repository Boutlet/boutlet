import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface RecentItem {
  q: string; // 검색어
  at: number; // 마지막 검색 시각 (epoch ms)
  count?: number; // 누적 검색 횟수(옵션)
}

export interface UseRecentSearchesOptions {
  scope: string; // ★ 필수: 주제/페이지 구분용 키 (예: 'btc', 'news', 'page:/explorer/btc')
  storageKeyPrefix?: string; // 기본: 'recent-searches:v2'
  maxItems?: number; // 기본: 20
  ttlMs?: number; // 예: 30일 = 1000*60*60*24*30
  normalizer?: (q: string) => string; // 기본: trim()
}

export interface UseRecentSearches {
  items: RecentItem[]; // 최신순
  queries: string[]; // 문자열 배열
  add: (query: string) => void; // 등록/갱신 (맨 앞으로)
  remove: (query: string) => void; // 해당 쿼리 제거
  clear: () => void; // 전체 비우기
  replaceAll: (next: RecentItem[]) => void; // 직접 세팅(고급)
}

const canUseDOM = () =>
  typeof window !== 'undefined' && typeof localStorage !== 'undefined';

const DEFAULT_PREFIX = 'recent-searches:v2';

function keyOf(prefix: string, scope: string) {
  return `${prefix}:${scope}`;
}

function safeParse(json: string | null): RecentItem[] {
  if (!json) return [];
  try {
    const arr = JSON.parse(json) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .filter(
        (it) => typeof (it as any)?.q === 'string' && typeof (it as any)?.at === 'number',
      )
      .map((it: any) => ({
        q: it.q,
        at: it.at,
        count: typeof it.count === 'number' ? it.count : undefined,
      }));
  } catch {
    return [];
  }
}

function pruneTTL(list: RecentItem[], ttlMs?: number): RecentItem[] {
  if (!ttlMs) return list;
  const now = Date.now();
  return list.filter((it) => now - it.at <= ttlMs);
}

function upsert(list: RecentItem[], q: string): RecentItem[] {
  const now = Date.now();
  const idx = list.findIndex((it) => it.q === q);
  if (idx >= 0) {
    const it = list[idx];
    const updated = { ...it, at: now, count: (it.count ?? 0) + 1 };
    return [updated, ...list.slice(0, idx), ...list.slice(idx + 1)];
  }
  return [{ q, at: now, count: 1 }, ...list];
}

export function useRecentSearches(options: UseRecentSearchesOptions): UseRecentSearches {
  const {
    scope,
    storageKeyPrefix = DEFAULT_PREFIX,
    maxItems = 20,
    ttlMs,
    normalizer = (s) => s.trim(),
  } = options;

  const storageKey = useMemo(
    () => keyOf(storageKeyPrefix, scope),
    [storageKeyPrefix, scope],
  );
  const [items, setItems] = useState<RecentItem[]>([]);
  const mountedRef = useRef(false);

  // 초기 로드
  useEffect(() => {
    if (!canUseDOM()) return;
    const initial = pruneTTL(safeParse(localStorage.getItem(storageKey)), ttlMs)
      .sort((a, b) => b.at - a.at)
      .slice(0, maxItems);
    setItems(initial);
    mountedRef.current = true;
  }, [storageKey, maxItems, ttlMs]);

  // 같은 스코프 키에 대한 탭 간 동기화
  useEffect(() => {
    if (!canUseDOM()) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== storageKey) return;
      const next = pruneTTL(safeParse(e.newValue ?? null), ttlMs)
        .sort((a, b) => b.at - a.at)
        .slice(0, maxItems);
      setItems(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [storageKey, maxItems, ttlMs]);

  const persist = useCallback(
    (next: RecentItem[]) => {
      if (!canUseDOM()) return;
      const cleaned = pruneTTL(next, ttlMs)
        .sort((a, b) => b.at - a.at)
        .slice(0, maxItems);
      setItems(cleaned);
      localStorage.setItem(storageKey, JSON.stringify(cleaned));
    },
    [storageKey, maxItems, ttlMs],
  );

  const add = useCallback(
    (raw: string) => {
      const q = normalizer(raw);
      if (!q) return;
      persist(upsert(items, q));
    },
    [items, persist, normalizer],
  );

  const remove = useCallback(
    (raw: string) => {
      const q = normalizer(raw);
      persist(items.filter((it) => it.q !== q));
    },
    [items, persist, normalizer],
  );

  const clear = useCallback(() => {
    persist([]);
  }, [persist]);

  const replaceAll = useCallback(
    (next: RecentItem[]) => {
      persist(next ?? []);
    },
    [persist],
  );

  const queries = useMemo(() => items.map((it) => it.q), [items]);

  return { items, queries, add, remove, clear, replaceAll };
}
