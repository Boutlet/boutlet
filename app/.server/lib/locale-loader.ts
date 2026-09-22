import { DEFAULT_LANGUAGE } from '~/common/config';

import type {
  CommonJson,
  LocalizedJson,
  LocalizedJsonList,
  Namespace,
  NonCommonNamespace,
} from '../locales/locales.types';

export type LocaleDictionary = Record<string, unknown>;
export type LocaleModules = Record<string, () => Promise<LocaleDictionary>>;
export type NamespaceInput = Namespace | readonly NonCommonNamespace[];
export type LoadLocale = (
  language: string,
  namespaces: NamespaceInput,
) => Promise<LocaleDictionary>;

export interface Localizer {
  (namespace?: 'common'): Promise<CommonJson>;
  <N extends NonCommonNamespace>(namespace: N): Promise<LocalizedJson<N>>;
  <const N extends readonly NonCommonNamespace[]>(
    namespaces: N,
  ): Promise<LocalizedJsonList<N>>;
}

function normalizeBaseLang(language: string) {
  return language.toLowerCase().split('-')[0];
}

function isDictionary(value: unknown): value is LocaleDictionary {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mergeDictionaries(
  base: LocaleDictionary,
  addition: LocaleDictionary,
  namespace: NonCommonNamespace,
  parentPath: string[] = [],
): LocaleDictionary {
  const merged = { ...base };
  for (const [key, value] of Object.entries(addition)) {
    if (!(key in merged)) {
      merged[key] = value;
      continue;
    }
    const existing = merged[key];
    const path = [...parentPath, key];
    if (isDictionary(existing) && isDictionary(value)) {
      merged[key] = mergeDictionaries(existing, value, namespace, path);
      continue;
    }
    throw new Error(
      `[localization] Duplicate locale key "${path.join('.')}" in namespace "${namespace}".`,
    );
  }
  return merged;
}

/** Process-local caches contain only static dictionaries, never request data. */
export function createLocaleLoader(modules: LocaleModules): LoadLocale {
  const raw = new Map<string, Promise<LocaleDictionary | null>>();
  const merged = new Map<string, Promise<LocaleDictionary>>();

  function loadRaw(language: string, namespace: Namespace) {
    const base = normalizeBaseLang(language);
    const key = `${base}:${namespace}`;
    const cached = raw.get(key);
    if (cached) return cached;
    const pending = Promise.resolve()
      .then(async () => {
        const loader = modules[`../locales/${base}/${namespace}/index.ts`];
        if (!loader) return null;
        const bundle = await loader();
        if (!isDictionary(bundle)) {
          throw new Error(
            `[localization] Locale bundle "${base}/${namespace}" must export an object.`,
          );
        }
        return bundle;
      })
      .catch((error) => {
        raw.delete(key);
        throw error;
      });
    raw.set(key, pending);
    return pending;
  }

  async function loadWithFallback(language: string, namespace: Namespace) {
    const first = await loadRaw(language, namespace);
    if (first || normalizeBaseLang(language) === normalizeBaseLang(DEFAULT_LANGUAGE)) {
      return first;
    }
    return loadRaw(DEFAULT_LANGUAGE, namespace);
  }

  return (language, input = 'common') => {
    const namespaces: NonCommonNamespace[] =
      typeof input === 'string'
        ? input === 'common'
          ? []
          : [input]
        : [...new Set(input)].sort();
    const key = `${normalizeBaseLang(language)}:${namespaces.join('+')}`;
    const cached = merged.get(key);
    if (cached) return cached;
    const pending = Promise.resolve()
      .then(async () => {
        const common = await loadWithFallback(language, 'common');
        if (!common) throw new Error('[localization] Missing common locale bundle.');
        const bundles = await Promise.all(
          namespaces.map(async (namespace) => ({
            namespace,
            bundle: await loadWithFallback(language, namespace),
          })),
        );
        let result = common;
        for (const { namespace, bundle } of bundles) {
          if (!bundle) {
            throw new Error(`[localization] Missing locale bundle "${namespace}".`);
          }
          result = mergeDictionaries(result, bundle, namespace);
        }
        return result;
      })
      .catch((error) => {
        merged.delete(key);
        throw error;
      });
    merged.set(key, pending);
    return pending;
  };
}
