# Post comments

`PostCommentsProvider` owns UI coordination; `usePostComments` owns viewer/post-scoped server state and drafts. The provider belongs outside the responsive shell, and the feed overlay belongs outside virtual rows.

- Feed: `PostCommentsOverlayProvider` + `useOpenPostComments`; one desktop Dialog or mobile Drawer.
- Detail: `StreamedPostComments` receives the loader Promise and renders `PostCommentsProvider` + `PostCommentsSection`. Cached pages render immediately on return. Initial failures fall back to the same REST-backed controller.
- Other contexts: reuse `PostCommentsList` and `CommentComposer` inside a provider. Pass the actual scrolling element to the list; `null` waits for it to mount.
- `controller` / `mentionSearch` provider overrides are for isolated previews and tests. Normal consumers use the shared REST controller.

## Data and mutations

Initial detail comments use the React Router loader. Every later read/write uses Fastify `/api/posts/:postId/comments` and its existing replies/reactions/flags endpoints. Roots use `asc`, 40 items; replies use `asc`, 5 items. The server cursor is opaque and must never be derived from optimistic items or the single reply preview.

`scope.viewerId` isolates viewer state. Requests carry `X-Boutlet-Comment-Viewer`; creates carry a stable `Idempotency-Key`, reused on retry. The Server stores its fingerprint in existing `Comment.extra`; no migration is required. Optional `postCommentCount` and `parentReplyCount` reconcile the optimistic totals.

Post counts synchronize across `['lists', 'posts', { viewerId }]` cache entries, including detail and preview entries. Drafts and failed writes survive shell unmounts. Authentication reset clears comments, drafts, pending requests and raw Query cache. Inactive stores are bounded; pending work and drafts are retained.

The server and client keep canonical content as plain text with `@{handle}` mention tokens (400 Unicode code points). Reply targets normalize to a root thread. UI permissions are hints; the Server enforces access, ownership and post membership.

## Verification

- `yarn test:comments`: store/API races, mutation rollback, SSR stream/cache recovery, permissions, mentions and rendering.
- `/__bui/post/comments`: local fixture with latency/failure, inline/Dialog/Drawer, writing, editing, deletion and reactions. It does not call the production comment APIs.
