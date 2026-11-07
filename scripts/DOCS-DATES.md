# Documentation content dates

Each Markdown file owns its `updatedAt` UTC ISO timestamp. English, Japanese and Korean share a document ID, but their dates are independent. `publishedAt` is optional: a Git commit does not prove when a page became publicly available, so the initial backfill omits it.

The committed `docs-dates.snapshot.json` records each document's content hash and either a verified Git commit or an explicitly recorded editorial revision supporting its date. Snapshot version 1 accepts both forms; every entry must contain exactly one. `yarn docs:check` compares the real compiled document, expanded example Markdown, example fixtures and referenced local media bytes. Build time, request time and filesystem modification time never supply a date. The validation clock only rejects future dates. Preview documents participate in the same checks.

## Record an uncommitted editorial revision

When a document edit is complete but no Git commit has been requested, record the actual editorial event directly. Choose a revision label for this completed edit and explicitly supply its actual UTC edit timestamp. Keep that same timestamp for the dry run and final write; do not substitute a later build, request or file modification time.

```sh
node --import tsx scripts/docs-dates.ts --record-edit --revision <edit-label> --updated-at <actual-edit-ISO-UTC>
node --import tsx scripts/docs-dates.ts --record-edit --revision <edit-label> --updated-at <actual-edit-ISO-UTC> --write
yarn docs:check
```

This mode needs neither a Git checkout nor `--repo`, and it creates no commit. Changed documents receive the supplied timestamp and `editorialRevision: { id, updatedAt }` provenance tied to their current content hash. They do not claim a `sourceCommit`. Unchanged documents keep their previous dates and exact Git or editorial provenance; new documents can receive their first date from this explicit edit record.

Missing or non-UTC timestamps, future or backwards dates, and date-only edits are rejected before files are written. A previously recorded label/timestamp pair cannot be reused for different content: record the actual subsequent edit as a new editorial revision. This command must not run automatically on build or request. It does not establish `publishedAt` or imply a public release.

## Record a verified Git content commit

When using Git provenance, the actual Markdown or rendered-example changes must already be committed. Changes to editor fixtures must include their matching generated Markdown and any media changes. Then run:

```sh
node --import tsx scripts/docs-dates.ts --record --repo . --commit <content-commit>
node --import tsx scripts/docs-dates.ts --record --repo . --commit <content-commit> --write
yarn docs:check
```

The first command is a dry run. The second updates only documents whose real content changed, using the chosen commit's timestamp, and records the snapshot. Commit those metadata and snapshot changes together only when committing is intended. New documents can omit `updatedAt` until this recording step supplies their first verified date. Existing unchanged editorial records are preserved by this mode too.

The current document and relevant compiler/example/media sources must match the selected commit. A commit that merely touched a similar path is insufficient. When using a staging directory without Git history, pass `--repo /path/to/the/matching/checkout`; mismatched uncommitted content fails validation. A date-only change without a content change is rejected.

The one-time `--backfill --repo <checkout> --write` mode reads each file's content history, skips date-only metadata commits, and refuses ambiguous later example dependencies. It cannot overwrite an existing snapshot. Do not remove the snapshot to bypass a stale-content check.
