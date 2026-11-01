# External embed preloading

Post feeds, post details and the editor use one client-side loading controller in
`app/components/ui/patterns/iframe-embed/embed-loading.ts`. Server/Worker jobs and
database caches are not involved.

## Loading policy

Distances use the nearest internal scrollport's height, falling back to the window
only on standalone pages. In the WebApp this is normally `#root`; a nearer editor
or Drawer scrollport takes precedence. Observers are shared per root and provider
policy and rebuild when the root height changes.

| Embed                             | Early preparation                | Actual viewer creation |
| --------------------------------- | -------------------------------- | ---------------------- |
| X, Threads, Instagram             | SDK at 3 viewport heights        | 2 viewport heights     |
| YouTube, Notion, Google Workspace | Preconnect at 3 viewport heights | 2 viewport heights     |

The SDK loaders retain their existing per-document promises and official provider
APIs. SDK preparation and iframe preconnect never occupy a render slot. All viewers share one render
queue: 3 on desktop, 2 below 768px window width, or 1 when Save-Data is enabled.
Visible viewers take priority over speculative work. Queued work leaving the
preload range is discarded, while an already running viewer is allowed to finish.
Hidden documents pause new admissions. History restoration pauses speculative
work while allowing actually visible viewers to load.

Iframe warm-up prepares only the validated provider origin and does not fetch the
iframe document. Only the validated HTTPS YouTube, Workspace and published
Notion host origins are prepared. Repeated cards share per-document connection
hints, including existing hints, with at most eight origins per document. This
limit applies only to speculative connections; it never blocks actual iframe
loading. Actual iframe admission happens after hydration. Once admitted the iframe uses
`loading="eager"`, so native lazy loading cannot add a second viewport gate. The
slot remains occupied until load, error or the 20-second iframe deadline. Social
providers retain their existing deadlines; a shared 25-second watchdog prevents
an unsettled provider callback from blocking the whole queue. Late completions
and removed generations cannot update the current viewer. An iframe load event
means the document loaded; it is not a guarantee that YouTube has emitted its
separate player `onReady` event.

## DOM, retention and layout

The post feed opts into a three-viewport DOM warm-up range for **already loaded**
cards. The extra mount budget is 24 on scrollports at least 768px wide, or 12 on
narrower scrollports. Cached virtualizer geometry selects a bounded neighborhood;
there is no full-list scan or extra DOM measurement loop on scroll. The ordinary
overscan, lane assignment, infinite-scroll page boundary and cursor remain owned
by their existing implementations. At page boundaries, the iframe still has to
wait for the next feed data page; increasing its preload distance cannot load a
post that has not arrived yet.

Only started viewers join the retention pool. Nearby and focused/interacting
viewers are protected; far inactive viewers retain only the latest 6 entries, or
3 on mobile. Pointer interaction has a five-second grace period. Cross-origin
playback cannot be detected generically, so focus/interaction is protected without
claiming to infer whether a foreign player is playing. This cache retains DOM
inside the current list; it does not persist iframes across navigation or sign-in.

Social embeds keep the existing bounded height cache and layout stabilization.
Failure keeps the reserved viewport and offers an explicit retry and source link
where interactive UI is available. Feed widget previews keep their existing
whole-card link to post details. Title, preview expansion and callback changes do
not recreate an existing social iframe. Real content/theme/language changes still
create a new generation when required by the provider.

This policy does not change post view/read counting, native-video autoplay,
Masonry/list data prefetch (2 / 1.5 viewport heights), the explore 100-item automatic
load limit, or history-position restoration. External SDK/server latency can still
exceed the available preload window during rapid scrolling.

## Verification

```sh
yarn test:embeds
node --import tsx --test app/components/data/virtual-masonry/*.test.tsx app/lib/lists/*.test.ts app/hooks/use-list-scroll-restoration.test.ts app/hooks/use-infinite-list-sentinel.test.ts
```

The embed suite covers shared observers, SDK deduplication, priority/concurrency,
offscreen cancellation, hydration, deadlines, retry, retention and late events.
An isolated browser fixture using the real controller and a nested `#root`
scrollport also confirmed pre-viewport creation and the desktop concurrency cap;
it sends no requests to real embed providers. Live provider speed and Windows
browser performance should still be checked against representative production
posts after deployment.
