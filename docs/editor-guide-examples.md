# Editor guide examples

The `editor.md` guide is localized in `app/docs/content/{ko,en,ja}`. A standalone
`<!-- post-example: headings -->` comment inserts one approved example. IDs and
localized Post documents live in `.server/services/docs/editor-examples.ts`.

The docs compiler resolves these comments only outside code fences. The HTML page
renders the original Post document with `PostDocumentRenderer`; its Markdown
endpoint expands each comment to the generated canonical Post Markdown. Examples
do not become document outline entries or leak into navigation/search summaries.

The committed `editor-examples.generated.json` is produced with Server's actual
`postDocumentToMarkdown` and `replaceMarkdownFilePlaceholders` functions. It is
build-time data, not a second serializer. Production WebApp builds do not need a
Server checkout. Changing an example invalidates its fixture fingerprint until
regeneration.

With the matching Server checkout at `../server` and dependencies installed:

```sh
yarn docs:examples:generate
yarn docs:examples:check
yarn docs:check
yarn test:docs
```

Pass `--server-dir /path/to/server` to either example command when necessary.
The generator validates Post schemas and uses the same file-link resolver as
published Post Markdown. Converter source fingerprints and fixture fingerprints
are recorded. A fresh check compares all localized examples against Server.

Media assets are small, stable public fixtures under `public/docs/editor`; there
are no database fixtures, uploads, signed URLs, or published sample posts.
Example UI is lazy-loaded only on guides that contain examples. Its headings keep
Post typography with visual tags so the surrounding document retains one H1 and
its own outline. Ordinary docs keep their existing exact-source Markdown behavior.
