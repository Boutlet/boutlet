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
- `lanes`, `gap`, `laneAssignmentMode: 'measured'`, and `measureElement` support
  unequal heights and content that grows after images load. New pages extend
  downward; measured items retain their lane during append.
- Provide stable unique keys. `estimateSize` accepts a number or `(item, index)
  function; estimates close to the normal card height reduce initial movement.
- The server and first hydration render use the same ordinary grid markup.
  At most `initialItemCount` cards (default 20) mount during this phase, including
  returns to a cache with hundreds of rich cards. Virtual positions start after
  the scrollport and container are measured; the full loaded list then remains
  available by scrolling. Set `initialItemCount` explicitly to tune this batch.
- The outer element disables browser scroll anchoring so TanStack's size
  correction and the route's anchor restoration are not applied twice.
- Width/lane changes create fresh measurement geometry. A bounded, 30-minute,
  in-memory cache preserves measured heights on return to the same scope,
  layout, and column width. It stores IDs and sizes, never item contents. Pass a
  cache key containing the current viewer and data scope, plus layout. Snapshots
  preserve measured sizes, not TanStack's private lane-assignment map; after late
  media growth, a remount may rebalance lanes. History restoration aligns the
  saved item using its current offset rather than assuming identical grid geometry.
- `virtualizerRef` exposes `getItemOffset(id)` in scrollport coordinates and
  `subscribe(listener)` for the existing `useListScrollRestoration` hook. The
  handle stays stable while geometry is rebuilt. The hook remains responsible
  for history offsets and user cancellation.
- A stateful child can call `useVirtualItemRetention(active)` to keep its row in
  the mounted range after loading starts. External widgets use this to preserve
  their iframe/SDK instance when scrolled offscreen; rows without active widgets
  still unmount normally. Multiple widgets retain independently and release their
  claims when removed. Removed posts, route/auth scope changes and geometry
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
