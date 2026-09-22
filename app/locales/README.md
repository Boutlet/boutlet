# V2 UI translations

See [the locale conventions](../.server/locales/README.md) for adding messages,
using the React translator, and validating English/Japanese/Korean parity.

Each feature owns its `messages.json`; auth and date formatting use named fragments.
Message IDs are stable identifiers: changing wording does not require renaming keys.
The suffix on migrated IDs avoids collisions between distinct Korean messages.

Run `yarn locales:check` after editing dictionaries. It checks en/ja/ko keys,
interpolation parameters, and literal UI message references in application code.
