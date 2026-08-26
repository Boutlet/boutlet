// translation-cache.ts
import { type DBSchema, type IDBPDatabase, openDB } from 'idb';

import { sha256Hex } from '~/lib/crypto/sha256';

export type TranslationProvider = 'google' | 'deepl' | 'custom';

export type TranslationCacheEntry = {
  key: string;

  provider: TranslationProvider;
  sourceLang: string;
  targetLang: string;

  // 원문(디버깅/운영 확인용: 필요 없으면 빼도 됨)
  sourceText: string;

  translatedText: string;

  createdAt: number;
  updatedAt: number;
  lastUsedAt: number;
  hitCount: number;

  // 캐시 무효화 전략
  version: number; // 앱/번역 정책 버전
  expiresAt?: number; // TTL 있으면 설정
};

type TranslationCacheDBSchema = DBSchema & {
  translations: {
    key: string; // cache key (sha256 hex)
    value: TranslationCacheEntry;
    indexes: {
      'by-lastUsedAt': number;
      'by-expiresAt': number;
      'by-updatedAt': number;
    };
  };
};

export type TranslationCacheOptions = {
  dbName?: string;
  storeName?: keyof TranslationCacheDBSchema;
  dbVersion?: number;

  provider: TranslationProvider;

  // 캐시 무효화용 (번역 품질 정책 바뀌면 올려서 전체 invalidate)
  cacheVersion: number;

  // ms 단위 TTL (예: 90일 = 90*24*60*60*1000). undefined면 만료 없음.
  ttlMs?: number;

  // 메모리 LRU
  memoryMaxEntries?: number;

  // 원문 정규화 옵션(너무 공격적으로 하면 의미 변형될 수 있어 최소화)
  normalize?: (text: string) => string;
};

/** 최소 정규화: 앞뒤 공백 trim + 연속 공백을 1칸으로 + 개행 표준화 */
export const defaultNormalize = (text: string) =>
  text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();

/** 브라우저와 Node.js에서 동일한 SHA-256 hex 키 생성 */
export const makeTranslationCacheKey = (input: string): Promise<string> =>
  sha256Hex(input);

/** 간단 LRU Map */
class LruMap<V> {
  private map = new Map<string, V>();
  constructor(private max = 500) {}

  get(key: string): V | undefined {
    const v = this.map.get(key);
    if (v === undefined) return undefined;
    // refresh order
    this.map.delete(key);
    this.map.set(key, v);
    return v;
  }

  set(key: string, value: V) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.max) {
      const firstKey = this.map.keys().next().value as string | undefined;
      if (firstKey) this.map.delete(firstKey);
    }
  }

  delete(key: string) {
    this.map.delete(key);
  }

  clear() {
    this.map.clear();
  }
}

export class TranslationCache {
  private dbPromise: Promise<IDBPDatabase<TranslationCacheDBSchema>>;
  private opts: Required<
    Pick<
      TranslationCacheOptions,
      'dbName' | 'storeName' | 'dbVersion' | 'memoryMaxEntries' | 'normalize'
    >
  > &
    Omit<
      TranslationCacheOptions,
      'dbName' | 'storeName' | 'dbVersion' | 'memoryMaxEntries' | 'normalize'
    >;

  private memory: LruMap<TranslationCacheEntry>;
  private inFlight = new Map<string, Promise<string | null>>();

  constructor(options: TranslationCacheOptions) {
    this.opts = {
      dbName: options.dbName ?? 'app-translation-cache',
      storeName: (options.storeName ?? 'translations') as 'translations',
      dbVersion: options.dbVersion ?? 1,
      memoryMaxEntries: options.memoryMaxEntries ?? 500,
      normalize: options.normalize ?? defaultNormalize,

      provider: options.provider,
      cacheVersion: options.cacheVersion,
      ttlMs: options.ttlMs,
    };

    this.memory = new LruMap<TranslationCacheEntry>(this.opts.memoryMaxEntries);

    this.dbPromise = openDB<TranslationCacheDBSchema>(
      this.opts.dbName,
      this.opts.dbVersion,
      {
        upgrade(db) {
          if (!db.objectStoreNames.contains('translations')) {
            const store = db.createObjectStore('translations', { keyPath: 'key' });
            store.createIndex('by-lastUsedAt', 'lastUsedAt');
            store.createIndex('by-expiresAt', 'expiresAt');
            store.createIndex('by-updatedAt', 'updatedAt');
          }
        },
      },
    );
  }

  /** 키 생성: provider + lang pair + normalized text + version */
  async buildKey(params: {
    sourceLang: string;
    targetLang: string;
    text: string;
  }): Promise<string> {
    const normalizedText = this.opts.normalize(params.text);
    const input = [
      this.opts.provider,
      `${params.sourceLang}>${params.targetLang}`,
      `v=${this.opts.cacheVersion}`,
      normalizedText,
    ].join('\n');
    return makeTranslationCacheKey(input);
  }

  private isExpired(entry: TranslationCacheEntry, now = Date.now()): boolean {
    if (entry.version !== this.opts.cacheVersion) return true;
    if (entry.expiresAt !== undefined && entry.expiresAt <= now) return true;
    return false;
  }

  /** 캐시 조회 (memory -> idb) */
  async get(params: {
    sourceLang: string;
    targetLang: string;
    text: string;
  }): Promise<string | null> {
    const key = await this.buildKey(params);

    // 1) memory
    const mem = this.memory.get(key);
    if (mem && !this.isExpired(mem)) {
      // hit 업데이트는 메모리만 올려두고, 필요시 batch로 flush해도 됨.
      mem.hitCount += 1;
      mem.lastUsedAt = Date.now();
      this.memory.set(key, mem);
      // idb 업데이트는 빈번할 수 있어서 여기선 생략(원하면 updateHit로)
      return mem.translatedText;
    } else if (mem && this.isExpired(mem)) {
      this.memory.delete(key);
    }

    // 2) idb
    const db = await this.dbPromise;
    const entry = await db.get('translations', key);

    if (!entry) return null;

    if (this.isExpired(entry)) {
      // 만료/버전 불일치면 삭제
      await db.delete('translations', key);
      return null;
    }

    // hit meta update
    const now = Date.now();
    const updated: TranslationCacheEntry = {
      ...entry,
      hitCount: (entry.hitCount ?? 0) + 1,
      lastUsedAt: now,
      updatedAt: now,
    };

    // write back (빈번하면 배치 고려)
    await db.put('translations', updated);

    // warm memory
    this.memory.set(key, updated);

    return updated.translatedText;
  }

  /** 캐시 저장 */
  async set(params: {
    sourceLang: string;
    targetLang: string;
    text: string;
    translatedText: string;
  }): Promise<void> {
    const key = await this.buildKey(params);
    const now = Date.now();
    const expiresAt = this.opts.ttlMs ? now + this.opts.ttlMs : undefined;

    const entry: TranslationCacheEntry = {
      key,
      provider: this.opts.provider,
      sourceLang: params.sourceLang,
      targetLang: params.targetLang,
      sourceText: this.opts.normalize(params.text),
      translatedText: params.translatedText,

      createdAt: now,
      updatedAt: now,
      lastUsedAt: now,
      hitCount: 0,

      version: this.opts.cacheVersion,
      expiresAt,
    };

    const db = await this.dbPromise;
    await db.put('translations', entry);

    this.memory.set(key, entry);
  }

  /**
   * "캐시 있으면 반환, 없으면 translateFn 호출 후 저장" (in-flight dedupe 포함)
   * translateFn은 실제 번역 호출 함수 (google translate 등)
   */
  async getOrTranslate(params: {
    sourceLang: string;
    targetLang: string;
    text: string;
    translateFn: (p: {
      sourceLang: string;
      targetLang: string;
      text: string;
    }) => Promise<string>;
  }): Promise<string> {
    const key = await this.buildKey(params);

    // 1) 캐시 hit
    const cached = await this.get(params);
    if (cached !== null) return cached;

    // 2) in-flight dedupe
    const existing = this.inFlight.get(key);
    if (existing) {
      const v = await existing;
      if (v !== null) return v;
      // null이면 아래에서 다시 처리
    }

    const promise = (async () => {
      try {
        const translated = await params.translateFn({
          sourceLang: params.sourceLang,
          targetLang: params.targetLang,
          text: params.text,
        });
        await this.set({
          sourceLang: params.sourceLang,
          targetLang: params.targetLang,
          text: params.text,
          translatedText: translated,
        });
        return translated;
      } catch (_e) {
        // 번역 실패 시 캐시 저장 안 함
        return null;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);

    const translated = await promise;
    if (translated === null) {
      // 실패했으면 원문 반환 or throw 선택
      // 여기서는 원문 반환 (원하면 throw로 바꿔도 됨)
      return params.text;
    }
    return translated;
  }

  /** 만료된 레코드 정리 (선택) */
  async cleanupExpired(limit = 200): Promise<number> {
    const db = await this.dbPromise;
    const tx = db.transaction('translations', 'readwrite');
    const index = tx.store.index('by-expiresAt');

    const now = Date.now();
    let deleted = 0;

    // expiresAt가 없는 레코드는 index에서 검색하기 어려우니(undefined), expiresAt 설정한 것만 대상으로 정리
    let cursor = await index.openCursor(IDBKeyRange.upperBound(now), 'next');
    while (cursor && deleted < limit) {
      await cursor.delete();
      deleted += 1;
      cursor = await cursor.continue();
    }

    await tx.done;
    return deleted;
  }

  /** 전체 삭제 (선택) */
  async clearAll(): Promise<void> {
    const db = await this.dbPromise;
    await db.clear('translations');
    this.memory.clear();
    this.inFlight.clear();
  }
}
