# VirtualMasonry

A generic, vertical masonry/list view using `@tanstack/react-virtual`. It owns
item measurement and the mounted DOM range; loaders, React Query caches, REST calls,
errors, and infinite-scroll status stay in the caller.

```tsx
<VirtualMasonry
  items={items}
  getItemKey={(item) => item.id}
  renderItem={(item) => <Card item={item} />}
  scrollElement={rootEl}
  columns={layout === 'list' ? 1 : undefined}
  minColumnWidth={300}
  maxColumns={3}
  gap={16}
  cacheKey={hashKey([queryKey, layout])}
  containerRef={listRef}
  virtualizerRef={virtualizerRef}
  aria-label="포스트 목록"
/>;
{
  /* Put the existing intersection sentinel and loading/error footer here. */
}
```

- The supplied element is the existing scrollport. No nested scrolling or API
  requests are introduced. Container width selects 1–3 columns by default.
- `lanes`, `gap`, `laneAssignmentMode: 'estimate'`, and `measureElement` support
  unequal heights and content that grows after images load. New pages extend
  downward; all items retain their lane during measurement and append, including
  cards whose first measured height exactly matches the estimate.
- Provide stable unique keys. `estimateSize` accepts a number or
  `(item, index, columnWidth?)` function; width-aware estimates close to actual
  card heights reduce initial movement. Post feeds precompute a bounded content
  summary when data changes and cache estimates for a few recent widths.
- The server and first hydration render use the same ordinary grid markup.
  At most `initialItemCount` cards (default 20) mount during this phase, including
  returns to a cache with hundreds of rich cards. Virtual positions start after
  the scrollport and container are measured; the full loaded list then remains
  available by scrolling. Set `initialItemCount` explicitly to tune this batch.
- The outer element disables browser scroll anchoring so TanStack's size
  correction and the route's anchor restoration are not applied twice.
- Automatic height corrections are instantaneous even when the scroll root has
  CSS smooth scrolling. Multi-column correction follows one actually visible
  anchor: resizing an earlier card compensates only in that anchor's lane.
  User input/external scrolling reselects it; own corrections retain its identity.
  Single-column mode retains TanStack's correction predicate.
- ResizeObserver measurements are processed before paint without another rAF
  delay. Rich item content is memoized separately from its moving wrapper.
- History restoration calls the adapter's optional `setScrollRestorationActive`
  while it owns the saved anchor, suppressing competing height corrections.
  Scroll snapshots project cached geometry immediately and collect DOM geometry
  once per frame, shared with virtual commits/resize notifications.
- Width/lane changes create fresh measurement geometry. A bounded, 30-minute,
  in-memory cache preserves measured heights on return to the same scope,
  layout, and column width. It stores IDs and sizes, never item contents. Pass a
  cache key containing the current viewer and data scope, plus layout. Snapshots
  preserve measured sizes, not TanStack's private lane-assignment map; after late
  media growth, a remount may rebalance lanes. History restoration aligns the
  saved item using its current offset rather than assuming identical grid geometry.
  Width/origin changes below half a CSS pixel keep the existing geometry unless
  a responsive column threshold is crossed, avoiding scaling-related remount noise.
- `virtualizerRef` exposes `getItemOffset(id)` in scrollport coordinates and
  `subscribe(listener)` for the existing `useListScrollRestoration` hook. The
  handle stays stable while geometry is rebuilt. The hook remains responsible
  for history offsets and user cancellation.
- The same handle exposes `getLoadBoundaryOffset()` for early page loading. It
  returns the shortest nonempty lane's loaded end, including the scroll margin,
  or `null` before measured geometry is available. A list returns its final
  item's end. It reads the full measured/estimated layout, including unmounted
  tail items, rather than the currently rendered or retained cards. Its tail
  scan is reused until geometry changes; preloading neither expands overscan nor
  measures extra DOM or changes card placement. The caller owns request limits,
  scroll restoration gating, and loading/error presentation.
- `preloadViewportMultiplier` separately opts into a pixel-based DOM warm-up
  horizon for already loaded cards. It preserves the ordinary item overscan and
  adds at most 24 nearby cards on wider scrollports, or 12 below 768px. Candidate
  geometry reads are bounded; the mounted range is never used to fetch pages or
  place cards. History restoration suppresses these extra warm mounts until its
  saved anchor settles. The shared post feed uses three viewport heights.
- A stateful child can call `useVirtualItemRetention(active)` to keep its row in
  the mounted range while needed. That generic API remains unchanged. External
  embeds use `useEmbedRetention(ref, active)` instead: only actual started viewers
  register, near/focused/interacting viewers are protected, and the far recent
  cache is limited to six viewers (three on mobile). SDK warm-up is not activity.
  Cross-origin playback cannot be inferred generically: iframe focus protects the
  viewer, while pointer interaction has a short release grace. Multiple widgets
  release their independent claims when removed. Route/auth changes and geometry
  rebuilds discard the corresponding DOM; this is not a cross-route iframe cache.
- A focused item's wrapper remains mounted while scrolling. DOM order follows
  input order and items include list semantics and their loaded-list position.
- Apply horizontal padding outside this component. Footer/status content must
  remain after the spacer rather than inside absolutely positioned items.

Reference: https://tanstack.com/virtual/latest/docs/api/virtualizer

Run the scoped tests:

```sh
node --import tsx --test app/components/data/virtual-masonry/*.test.tsx
```
