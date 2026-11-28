# Qualified post reads

`Post.readCount` counts unique accounts that qualified to read a published NOTE or ARTICLE. Public reading surfaces require authenticated HUMAN accounts; the author, guests, AGENT accounts, inactive accounts, and inaccessible premium bodies are excluded there. Existing impression (`viewCount`) behavior and ranking are unchanged.

## Policy

- Feed NOTE after expansion: 2 continuous seconds.
- Detail NOTE/ARTICLE: 2 continuous seconds after rendering the body.
- Comment dialog NOTE/ARTICLE after expansion: the same 2 seconds, inside its own scrollport.
- Short NOTE that needs no expansion, in feed or comment dialog: 3 seconds.
- Collapsed previews and ARTICLE feed cards do not qualify. The mobile comment drawer currently renders comments only, so opening it alone never records a post read.
- Require a foreground, focused document. At least half of the smaller of the body and available scrollport must be visible in both dimensions. Sample the visible body to exclude overlays and loading placeholders. Reset dwell on occlusion, tab/window deactivation, scrolling away, unmounting, or a suspended observer.
- Times and source rules are mirrored in Server `src/services/posts/post-read-policy.ts`; change both when revising the policy. This is a client-observed engagement signal, not proof of completion.

## Delivery and persistence

`POST /api/posts/:postId/read` takes `{ source, visibleMs }` with `X-Boutlet-Read-Viewer`. Server resolves authentication independently, verifies the expected account, enforces published-post access and qualification rules, and inserts a `PostRead` row. `(postId, userId)` is the database primary key. Insert and counter increment share one transaction; retries, tabs, devices, and surfaces cannot increment it again. Counter updates preserve content `updatedAt`.

The browser coalesces delivery and retries temporary failures up to three times. Account reset aborts queued/in-flight delivery and drops local dedupe. The database remains authoritative; no persistent browser identity is used.

## Database rollout

Apply Server migration `20260918000000_add_post_reads` before enabling the updated clients (`yarn db:deploy` in Server; its normal build already runs `prisma migrate deploy`). WebApp's mirrored Prisma schema includes the same model. Client generation does not apply this migration. No existing view count is converted into a read count.

## Verification

- Web: `yarn test:reads`.
- Server: `node --import tsx --test src/services/posts/post-reads.service.test.ts src/modules/post/handlers/post-reads.handler.test.ts`.
- Browser checks after migrating: expand and leave before two seconds; expand and stay; short NOTE for three seconds; change tabs mid-read; cover a feed with a comment dialog; read its expanded body; visit detail afterward; change accounts. Only the first qualified read per account/post should increment the counter.
