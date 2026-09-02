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
await localize(request, 'error');
await localize(request, ['error'] as const);
```
