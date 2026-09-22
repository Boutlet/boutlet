# Locale bundles

Each language is divided into namespace bundles. A namespace contains small JSON
fragments and one `index.ts` entry that explicitly assembles their public shape.

```text
en/
  common/
    index.ts
    meta.json
  error/
    index.ts
    validation.json
```

## Conventions

- English (`en`) is the reference structure. Every supported language must have
  the same namespaces, fragment paths, keys, value types, and `{{placeholders}}`.
- Keep `common` limited to text required globally or by the root document.
- Put feature-specific text in a feature namespace such as `editor` or `wallet`.
- Let a fragment own one semantic section and assemble it explicitly in
  `index.ts`; do not combine fragments with object spreads that can overwrite
  keys silently.
- Add each new namespace bundle to `NamespaceMap` in `locales.types.ts`.
- Run `yarn locales:check` after changing locale files.

`localize` always includes `common` and accepts either one feature namespace or
multiple namespaces:

```ts
const ctx = getRequestContext(context);
await ctx.localize('error');
await ctx.localize(['error'] as const);
```

Import `getRequestContext` from `~/.server/lib/request-context` in route loaders
and actions. The root middleware creates the context for every server request.
It resolves the language using the URL `langOrSlug`, language cookie, and
`Accept-Language` (in that order). All namespace calls reuse those request values.
Dictionary loading and merging are cached by language and normalized namespace
set across requests, including in-flight work. Treat returned dictionaries as
read-only. Failed loads can be retried by a later call.

Non-router code with an explicit language can use `loadLocale(language, namespaces)`
from `~/.server/lib/localization`; it does not read cookies or headers.

## Interactive V2 UI

V2 UI dictionaries live in `app/locales/{en,ko}/{namespace}` so React
components can import them without importing a server-only module. The matching
entries in this directory re-export those bundles; the existing common, error and
notifications bundles keep their original paths. There is one source for each message.

The root `UiLocaleProvider` receives the same request language as server localization.
Use `useUiTranslation()` in React components, and
`createUiTranslator(language)` in non-React code with an explicit request language.
`uiText` is for client callbacks; server callers must pass their request language.
Do not resolve UI labels at module scope or use a mutable global language.

Store complete sentences with `{{namedPlaceholders}}` when word order can change.
Keep user content, identifiers and protocol values out of UI translation.
Label keys in static menu definitions are resolved when rendering.
English, Japanese and Korean are the supported UI languages; language names retain
their endonyms.

`yarn locales:check` validates both locale trees, including namespaces, fragments,
keys and interpolation parameters.
