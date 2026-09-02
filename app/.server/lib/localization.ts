/* eslint-disable no-redeclare */
import { resolveAcceptLanguage } from 'resolve-accept-language';

import { DEFAULT_LANGUAGE, LANGUAGES } from '~/common/config';

import type {
  CommonJson,
  LocalizedJson,
  LocalizedJsonList,
  Namespace,
  NonCommonNamespace,
} from '../locales/locales.types';
import { languageCookie } from '../services/cookies/cookie.service';

type LocaleDictionary = Record<string, unknown>;
type LocaleModuleLoader = () => Promise<LocaleDictionary>;
type NamespaceInput = Namespace | readonly NonCommonNamespace[];

// * Accept-Language 헤더에서 가장 적합한 언어를 결정 (언어 코드만 반환: 'en', 'ko')
export const getAcceptLanguage = (request: Request) => {
  const header = request.headers.get('accept-language');
  const defaultBase = DEFAULT_LANGUAGE.split('-')[0];
  if (!header) return defaultBase;
  const resolved = resolveAcceptLanguage(header, LANGUAGES, DEFAULT_LANGUAGE);
  const lang = typeof resolved === 'string' ? resolved : DEFAULT_LANGUAGE;
  return lang.split('-')[0];
};

// 각 언어/namespace의 index.ts가 내부 JSON 조각을 하나의 bundle로 조립한다.
const localeModules = import.meta.glob<LocaleDictionary>('../locales/*/*/index.ts', {
  import: 'default',
});

const rawCache = new Map<string, LocaleDictionary | null>();
const mergedCache = new Map<string, LocaleDictionary>();

// 언어 코드 정규화 (예: 'en-US' -> 'en')
function normalizeBaseLang(lang: string) {
  return lang.toLowerCase().split('-')[0];
}

function isLocaleDictionary(value: unknown): value is LocaleDictionary {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// namespace bundle 로드 (캐시 사용)
async function loadLocaleRaw(
  language: string,
  namespace: Namespace,
): Promise<LocaleDictionary | null> {
  const baseLang = normalizeBaseLang(language);
  const key = `${baseLang}:${namespace}`;
  if (rawCache.has(key)) return rawCache.get(key) ?? null;

  const moduleKey = `../locales/${baseLang}/${namespace}/index.ts`;
  const loader = localeModules[moduleKey] as LocaleModuleLoader | undefined;
  if (!loader) {
    rawCache.set(key, null);
    return null;
  }

  const bundle = await loader();
  if (!isLocaleDictionary(bundle)) {
    throw new Error(
      `[localization] Locale bundle "${baseLang}/${namespace}" must export an object.`,
    );
  }

  rawCache.set(key, bundle);
  return bundle;
}

// 폴백 로드: 1) 요청 언어 -> 2) DEFAULT_LANGUAGE
async function loadWithFallback(language: string, namespace: Namespace) {
  const first = await loadLocaleRaw(language, namespace);
  if (first) return first;

  if (normalizeBaseLang(language) === normalizeBaseLang(DEFAULT_LANGUAGE)) {
    return null;
  }

  const fallback = await loadLocaleRaw(DEFAULT_LANGUAGE, namespace);
  return fallback ?? null;
}

function mergeLocaleDictionaries(
  base: LocaleDictionary,
  addition: LocaleDictionary,
  namespace: NonCommonNamespace,
  parentPath: string[] = [],
): LocaleDictionary {
  const merged: LocaleDictionary = { ...base };

  for (const [key, value] of Object.entries(addition)) {
    if (!(key in merged)) {
      merged[key] = value;
      continue;
    }

    const existing = merged[key];
    const currentPath = [...parentPath, key];

    if (isLocaleDictionary(existing) && isLocaleDictionary(value)) {
      merged[key] = mergeLocaleDictionaries(existing, value, namespace, currentPath);
      continue;
    }

    throw new Error(
      `[localization] Duplicate locale key "${currentPath.join('.')}" in namespace "${namespace}".`,
    );
  }

  return merged;
}

function normalizeNamespaces(input: NamespaceInput): NonCommonNamespace[] {
  if (typeof input === 'string') {
    return input === 'common' ? [] : [input];
  }

  return [...new Set(input)].sort();
}

// * 로케일 JSON 로드 및 병합
export async function localize(
  request: Request,
  namespace?: 'common',
  urlLocale?: string | null,
): Promise<CommonJson>;
export async function localize<N extends NonCommonNamespace>(
  request: Request,
  namespace: N,
  urlLocale?: string | null,
): Promise<LocalizedJson<N>>;
export async function localize<const N extends readonly NonCommonNamespace[]>(
  request: Request,
  namespaces: N,
  urlLocale?: string | null,
): Promise<LocalizedJsonList<N>>;
export async function localize(
  request: Request,
  namespaceInput: NamespaceInput = 'common',
  urlLocale?: string | null,
): Promise<LocaleDictionary> {
  const { language } = await languageCookie(request);
  const lang = urlLocale || language;
  const namespaces = normalizeNamespaces(namespaceInput);

  const mergedKey = `${normalizeBaseLang(lang)}:${namespaces.join('+')}:merged`;
  if (namespaces.length > 0 && mergedCache.has(mergedKey)) {
    return mergedCache.get(mergedKey)!;
  }

  const common = await loadWithFallback(lang, 'common');
  if (!common) {
    throw new Error('[localization] Missing common locale bundle.');
  }

  if (namespaces.length === 0) {
    return common;
  }

  const bundles = await Promise.all(
    namespaces.map(async (namespace) => ({
      bundle: await loadWithFallback(lang, namespace),
      namespace,
    })),
  );

  let merged: LocaleDictionary = common;
  for (const { bundle, namespace } of bundles) {
    if (!bundle) {
      throw new Error(
        `[localization] Missing locale bundle for namespace "${namespace}".`,
      );
    }
    merged = mergeLocaleDictionaries(merged, bundle, namespace);
  }

  mergedCache.set(mergedKey, merged);
  return merged;
}

// 에러 메시지 번역
export const localizedError = (request: Request) => localize(request, 'error');
