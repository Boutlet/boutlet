# Boutlet post editor

`/compose` uses `@boutlet/blocknote-core` and `@boutlet/blocknote-react` as the document engine. Its menus, toolbars, dialogs, inputs, and upload feedback belong to WebApp and use V2 primitives. The editor does not import the Mantine view or provider.

## Boundaries

- `post-editor.tsx`: authenticated author, channel, editor lifetime, save/publish/discard, and navigation protection.
- `ui/`: `BlockNoteViewRaw` with explicit controllers and V2 controls. Selection and floating positions stay with BlockNote.
- `schema/` and `blocks/`: supported document types, mentions, link previews, and theme-independent code highlighting.
- `serialization/`: restore Server `PostDocumentV1` into editor blocks and validate shapes before saving.
- `media/` and `~/lib/api/compose-media/`: file validation, presign → PUT → complete, block identity, cancellation, session checks, and Toast status.
- `~/lib/posts/compose/`: debounced, serialized draft snapshots. Publishing waits for the latest snapshot; response data never replaces the active editor document.
- `~/lib/api/compose/`: existing draft, publish, delete, and writable-channel APIs.
- `~/routes/pages/compose/`: route and client-only lazy loading. Its server loader restores the current author's most recently updated draft.

The Server owns conversion from raw `editorDocument` to its persisted document and Markdown. `NOTE`/`ARTICLE` classification remains server-owned; the toolbar reflects the latest successful draft save response and restores the saved type when reopening. Titles are authored as Heading blocks. Legacy standalone draft titles are preserved in the document before their separate title value is cleared. Display components continue using the existing normalized document contract.

## Extending the editor

Prefer adding WebApp controls around public BlockNote APIs. Fork changes are needed only for an engine-level behavior or a missing extension point; Boutlet business rules and primitives stay here.

When introducing a new block or attribute, update schema, hydration, validation, and the Server converter together. Verify a save/reopen round trip before exposing its UI. The current Server converter cannot preserve arbitrary block nesting, mixed nested list types, non-default list starts, or table header flags. Unsupported shapes are rejected instead of silently losing content.

Ordinary posts opt into block-paywall authoring through `allowPaywalls`. Quotes and participation posts remain free-only. Whole-post `PREMIUM` drafts and unsupported legacy shapes still offer a separate new post rather than being rewritten.

`paywall/` owns the section settings, reader preview, document helpers, and transaction guard. A paywall is a root-level block whose native BlockNote children hold the paid content. The toolbar or slash menu adds a section; the side menu can wrap an existing root block. Draft-only “remove paid section” unwraps the content after confirmation instead of deleting it. Nested paywalls and moving paid children into public content are rejected before autosave. Ordinary editing and undo/redo stay in the original editor.

Settings use a Drawer below the mobile breakpoint and a Dialog on larger screens. Price input stays local until Apply, so incomplete values never enter autosave. Reader preview uses an isolated read-only editor snapshot and never performs a payment. Public teaser title, description, and optional image can be edited separately from paid content.

Authenticated `GET /api/posts/paywall-capabilities` supplies supported currencies, decimals, networks, and the option limit. The picker supports alternative token prices and a default option; every option in a post must share a settlement network. Currently the Server catalog exposes GIWA Sepolia tUSDC only. Adding another currency requires real settlement support in the Server catalog, not just a UI label. Historical options and IDs are preserved; unavailable capabilities never silently replace an existing currency.

Published posts freeze paywall keys, section count, prices, and currencies in both the editor transaction guard and Server validation. The author may still edit paid content and public introduction fields. Install the Server capability endpoint before deploying the WebApp controls; no BlockNote fork or schema migration is needed.

Image and video blocks use registered uploads; the file panel does not accept external media URLs. Upload completion means the object has reached storage; Server derivative/transcoding processing may still continue. The upload hooks reject late results after a block, editor, or authentication session changes.

## Verification

Run `yarn test:compose` for draft ordering, API contracts, authentication changes, media validation, and actual BlockNote hydration round trips. Production compilation can be checked with `yarn react-router build`; the general `yarn build` script also generates the Prisma client.

Browser verification uses mocked API responses, including save failures, publish/discard, mentions, and file uploads, so no test posts are published to the real service.

## Published-post editing

`/posts/:postId/edit` loads the authorized `/edit-data` bundle only on the client and never puts it in public list caches. The author’s post menu open this route. The shared editor uses `mode="edit"`: no automatic writes, draft deletion, or republishing. `PUT /api/posts/:postId` sends only `editorDocument` and an empty `title` to rederive the title from Headings; existing channel, author, taxonomy, access mode, and payment settings remain server-owned. Existing paywall content can be edited with its original boundary/options, subject to Server's published-payment restrictions.

Saving locks editing, preserves the local document on failure, and refreshes detail/feed caches before returning to the post. Cancelling or leaving prompts for unsaved changes. Account changes abort or ignore stale loads/saves. Unsupported legacy blocks stop hydration with an explanation instead of silently dropping content. Older edit-data responses have no type; the type is left unknown until Server returns it on save.
