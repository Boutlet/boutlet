import Big from 'big.js';
import { Buffer } from 'buffer';
import { formatUnits } from 'viem';

import { MENTION_MARKUP_RE } from '~/common/regex';
import type { SafePost } from '~/common/types/data.types';
import type { ToJson, ToSafeJson } from '~/common/types/serialize.types';

// * localize 템플릿 문자열 치환
export const interpolate = (
  template: string,
  params: Record<string, string | number | boolean>,
) => {
  return template.replace(/{{\s*([\w.-]+)\s*}}/g, (_, key) =>
    key in params ? String(params[key]) : '',
  );
};

// * 세자리 콤마
export const toComma = (
  value: number | string,
  maxDecimals: number | undefined = 4,
  minDecimals?: number,
) => {
  if (typeof value === 'string') {
    value = parseFloat(value);
  }
  value = floorDecimals(value, maxDecimals);
  return value.toLocaleString(undefined, {
    maximumFractionDigits: maxDecimals,
    minimumFractionDigits: minDecimals,
  });
};

// * Query string으로 변환
export const formatQuery = (params: Record<string, any>) => {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (typeof value === 'undefined') return;
    if (Array.isArray(value)) {
      value.forEach((v) => {
        if (typeof v !== 'undefined') {
          searchParams.append(key, encodeURIComponent(String(v)));
        }
      });
    } else {
      searchParams.append(key, encodeURIComponent(String(value)));
    }
  });
  return searchParams.toString();
};

// * Query string 파싱
export const parseQuery = (queryString: string) => {
  const qs = queryString.startsWith('?') ? queryString.slice(1) : queryString;
  const sp = new URLSearchParams(qs);
  const params: Record<string, string | string[]> = {};
  for (const [key, value] of sp.entries()) {
    if (key in params) {
      const prev = params[key];
      if (Array.isArray(prev)) {
        prev.push(value);
      } else {
        params[key] = [prev, value];
      }
    } else {
      params[key] = value;
    }
  }
  return params;
};

// * JSON fetch
export const fetchJson = async <T = any>(
  url: string,
  options?: RequestInit,
): Promise<ToJson<T>> => {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  const data = (await response.json()) as ToJson<T>;
  return data;
};

export const fetchJsonWithStatus = async <T = any>(
  url: string,
  options?: RequestInit,
): Promise<{
  status?: number;
  headers?: Headers;
  data: ToJson<T & { error?: string; message?: string }>;
}> => {
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    });
    const status = response.status;
    const headers = response.headers;
    const data = (await response.json()) as ToJson<T>;
    return { status, headers, data };
  } catch (error) {
    console.error(error);
    return {
      data: {
        error: 'Unknown Error',
        message:
          error instanceof Error
            ? error.message
            : 'An error occurred while fetching data',
      } as ToJson<T & { error?: string; message?: string }>,
    };
  }
};

// * Safe Json 변환
export const toSafeJson = <T>(value: T): ToSafeJson<T> => {
  if (typeof value === 'bigint') return value.toString() as ToSafeJson<T>;
  if (value instanceof Date) return value.toISOString() as ToSafeJson<T>;
  if (Array.isArray(value)) {
    return value.map((v) => toSafeJson(v)) as ToSafeJson<T>;
  }
  if (value && typeof value === 'object') {
    const out: any = {};
    for (const [k, v] of Object.entries(value as any)) {
      out[k] = toSafeJson(v);
    }
    return out as ToSafeJson<T>;
  }
  return value as ToSafeJson<T>;
};

// * Buffer to string (ObjectId가 buffer화 된 경우 string으로 변환)
export const bts = (target?: any) => {
  if (typeof target === 'string') return target;
  if (target?.buffer) {
    return Buffer.from(Object.values(target.buffer as [])).toString('hex');
  } else if (typeof target?.toString === 'function') {
    return target.toString();
  }
  return '';
};

// * 디바운스
export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  delay: number,
  immediate?: boolean,
): ((...args: Parameters<T>) => void) => {
  let timeoutId: NodeJS.Timeout | null = null;
  let called = false;
  if (immediate) {
    return (...args: Parameters<T>) => {
      if (!called) {
        called = true;
        func(...args);
      }
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      timeoutId = setTimeout(() => {
        called = false;
      }, delay);
    };
  } else {
    return (...args: Parameters<T>) => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      timeoutId = setTimeout(() => {
        func(...args);
      }, delay);
    };
  }
};

// * 쓰로틀
export const throttle = <T extends (...args: any[]) => void>(
  func: T,
  delay: number,
): ((...args: Parameters<T>) => void) => {
  let timeoutId: NodeJS.Timeout | null = null;
  let lastArgs: Parameters<T> | null = null;

  return (...args: Parameters<T>) => {
    lastArgs = args;

    if (!timeoutId) {
      timeoutId = setTimeout(() => {
        if (lastArgs) func(...lastArgs);
        timeoutId = null;
        lastArgs = null;
      }, delay);
    }
  };
};

// * 클라이언트 사이드인지 확인
export const isClient = () =>
  typeof window !== 'undefined' && typeof document !== 'undefined';

// * 영어 첫 글자 대문자
export const cfl = (str: string) => {
  return str.charAt(0).toUpperCase() + str.slice(1);
};

// * 영어 첫 글자마다 대문자
export const cs = (str: string) => {
  return str.replace(/(^\s*[a-z])|([.!?]\s*[a-z])/g, (match) => match.toUpperCase());
};

// * 랜덤 정수
export const randomInt = (min: number, max: number) => {
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

// * 배열 아이템 셔플 (랜덤으로 뒤섞기)
export const shuffleArray = <T>(array: T[]): T[] => {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]]; // swap
  }
  return result;
};

// * 소수점자리 절삭
export const floorDecimals = (value: number, decimals: number) => {
  return Big(value ?? 0)
    .round(decimals, Big.roundDown)
    .toNumber();
};

// * 소수점자리 계산 (priceSale 100 -> 2자리, 1000 -> 3자리)
export const decimalPlaces = (base: number) => {
  return Math.log10(base);
};

// * 새로고침 없이 search param 설정
export const setSearchParam = (key: string, value?: string) => {
  if (!isClient()) return;
  const url = new URL(window.location.href);
  if (value) {
    url.searchParams.set(key, value);
  } else {
    url.searchParams.delete(key);
  }
  window.history.replaceState({}, '', url.toString());
};

// * 한국 숫자 단위로
export const toKoreanNumber = (num: number, maxDecimals: number = 2) => {
  if (num >= 1_0000_0000_0000) {
    // 조
    return toComma((num / 1_0000_0000_0000).toFixed(maxDecimals), 2, 2) + '조';
  }
  if (num >= 1_0000_0000) {
    // 억
    return toComma((num / 1_0000_0000).toFixed(maxDecimals), 2, 2) + '억';
  }
  if (num >= 1_0000) {
    // 만
    return toComma((num / 1_0000).toFixed(maxDecimals), 2, 2) + '만';
  }
  if (num >= 1000) {
    // 천
    return toComma((num / 1000).toFixed(maxDecimals), 2, 2) + '천';
  }
  return num.toString();
};

// * 문자열 줄이기
export const truncateString = (
  str: string,
  maxLength: number,
  includeHex: boolean = false,
) => {
  if (str.length <= maxLength) return str;
  const half = Math.floor((maxLength - 3) / 2);
  return (
    str.slice(0, includeHex ? half + 2 : half) + '...' + str.slice(str.length - half)
  );
};

// * 콤마형 숫자 숫자만 남기기
export const sanitizeNumber = (value: string): string => {
  if (!/^[\d,]+$/.test(value)) return value;
  return value.replace(/,/g, '');
};

// * Should Revalidate 유틸
export const shouldRevalidateBySearchParams = (
  currentUrl: URL,
  nextUrl: URL,
  paramsToCheck: string[],
): boolean => {
  return paramsToCheck.some((key) => {
    const currentVal = currentUrl.searchParams.get(key);
    const nextVal = nextUrl.searchParams.get(key);
    return currentVal !== nextVal;
  });
};

// * Mention Handles 추출 @{id}
export const extractMentionIds = (content: string): string[] => {
  content = content?.trim() || '';
  const ids = new Set<string>();
  for (const m of content.matchAll(MENTION_MARKUP_RE)) {
    const id = (m[1] ?? '').trim();
    if (id) ids.add(id);
  }
  return Array.from(ids);
};

// * mongoDB ObjectId를 숫자형으로 변환하는 함수
export const objectIdToNumber = (objectId: string) => {
  const timestamp = parseInt(objectId.substring(0, 8), 16);
  const sequence = parseInt(objectId.substring(18, 24), 16);
  return timestamp * 1000000 + sequence;
};

// * 별점 정규화 0..100 -> 0..5
export function normalizeScoreToFive(score: number): number {
  const clamped = Math.min(100, Math.max(0, score));
  return Math.round((clamped / 20) * 10) / 10;
}

// * 별점 정규화 0..100 -> 0..1
export function normalizeScoreToOne(score: number): number {
  const clamped = Math.min(100, Math.max(0, score));
  return clamped / 100;
}

// * clamp 함수 - n이 min보다 작으면 min, max보다 크면 max, 그 사이면 n 반환
export function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max);
}

// * 사파리 브라우저 감지
export function isSafariBrowser() {
  if (!isClient()) return false;
  const ua = navigator.userAgent;
  const isSafari = /Safari/i.test(ua);
  const isChrome = /Chrome|CriOS|Edg|EdgiOS|Firefox|FxiOS|SamsungBrowser/i.test(ua);
  return isSafari && !isChrome;
}

// * 포스트 제목 슬러그 생성
export const createPostTitleSlug = (title: string) => {
  return title
    .slice(0, 60)
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);
};

// * 포스트 경로 생성 (lang: en|ko|ja 다국어 경로)
export const getPostPath = (
  post: Pick<SafePost, 'id'> & { author: { handle: string } },
  lang?: string | null,
) => {
  const base = `/@${post.author.handle}/posts/${post.id}`;
  return lang ? `${base}/${lang}` : base;
};

// * 포스트 수정 경로
export const getPostEditPath = (
  post: Pick<SafePost, 'id'> & { author: { handle: string } },
) => {
  return `${getPostPath(post)}/edit`;
};

// * 언어 정규화
export function normalizeLocale(lang: string): 'en' | 'ja' | 'ko' | null {
  const base = lang.split('-')[0]?.toLowerCase();
  if (base === 'en' || base === 'ja' || base === 'ko') return base;
  return null;
}

// * 메타 텍스트 정규화
export const normalizeMetaText = (text: string) => {
  return text.replace(/\s+/g, ' ').trim().substring(0, 160).trim();
};

// * Atomic 포맷팅
export function formatAtomic(value: string | null | undefined, decimals: number) {
  if (value == null) return '--';
  try {
    return toComma(formatUnits(BigInt(value), decimals), Math.min(decimals, 4));
  } catch {
    return '--';
  }
}
