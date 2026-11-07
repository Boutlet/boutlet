# Documentation content dates

Each Markdown file owns its `updatedAt` UTC ISO timestamp. English, Japanese and Korean share a document ID, but their dates are independent. `publishedAt` is optional: a Git commit does not prove when a page became publicly available, so the initial backfill omits it.

The committed `docs-dates.snapshot.json` records each document's content hash and the Git commit supporting its date. `yarn docs:check` compares the real compiled document, expanded example Markdown, example fixtures and referenced local media bytes. Build time, request time and filesystem modification time never supply a date. The validation clock only rejects future dates. Preview documents participate in the same checks.

After editing content, commit the actual Markdown or rendered-example changes first. Changes to editor fixtures must include their matching generated Markdown and any media changes. Then run:

```sh
node --import tsx scripts/docs-dates.ts --record --repo . --commit <content-commit>
node --import tsx scripts/docs-dates.ts --record --repo . --commit <content-commit> --write
yarn docs:check
```

The first command is a dry run. The second updates only documents whose real content changed, using the chosen commit's timestamp, and records the snapshot. Commit those metadata and snapshot changes together. New documents can omit `updatedAt` until this recording step supplies their first verified date.

The current document and relevant compiler/example/media sources must match the selected commit. A commit that merely touched a similar path is insufficient. When using a staging directory without Git history, pass `--repo /path/to/the/matching/checkout`; mismatched uncommitted content fails validation. A date-only change without a content change is rejected.

The one-time `--backfill --repo <checkout> --write` mode reads each file's content history, skips date-only metadata commits, and refuses ambiguous later example dependencies. It cannot overwrite an existing snapshot. Do not remove the snapshot to bypass a stale-content check.
