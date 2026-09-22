# Page metadata and structured data

`PageSeo` renders React 19's native title, meta and link elements. JSON-LD is
owned by each route's typed `meta` export and rendered by React Router's `Meta`
inside `RouteJsonLd` in the root head. Pass an object through `script:ld+json`;
do not stringify it or render a second script in the page body. React Router
escapes the serialized script content.

## Shared graph

`app/lib/seo/json-ld.ts` builds one graph containing the Boutlet Organization,
WebSite and page. Site IDs end in `/#organization` and `/#website`; page IDs
end in `#webpage`. Content entities have separate IDs (`#post`, `#person`).

| Page                                                                  | Structured data                                              |
| --------------------------------------------------------------------- | ------------------------------------------------------------ |
| Home, explore, channel directory/detail, markets                      | CollectionPage                                               |
| Channel directory                                                     | Public channel ItemList already loaded for the UI            |
| Public user posts                                                     | ProfilePage with a public Person                             |
| Post detail                                                           | WebPage + Article or SocialMediaPosting                      |
| Asset detail                                                          | WebPage with a Thing subject; no offers or live price claims |
| Terms/privacy                                                         | WebPage with the actual Markdown document language           |
| Search, watchlist, private/account/edit pages, unfinished leaderboard | No content graph                                             |

Route meta descriptors replace inherited descriptors. Private leaf routes return
an empty list. Data-dependent routes also return an empty list on missing loader
data or a route error. Streamed posts/comments are never awaited for SEO, and
structured data adds no database or network requests.

## Post policy

`buildPostSeoData` is the shared projection used by normal metadata and JSON-LD.
It preserves the post routing policy:

- `/posts/:id` is the self-canonical, language-negotiated x-default URL.
- `/posts/:id/:lang` is self-canonical when that translation is available.
- A missing translation canonicalizes to the explicit original-language URL.
- Alternate links list only original/available translations (currently en/ja/ko
  post URLs). Public metadata never relies on purchased-only translations.
- `translationOfWork` and `workTranslation` reference the corresponding `#post`
  entities; they supplement the canonical and hreflang links.

A real title becomes the full headline. A title synthesized for the browser tab
is not used as an untitled NOTE's headline. Only stable public post images enter
the work node; the generic site image remains available for OG/Twitter fallback.
The published date is `publishedAt`; the modified date uses `lastEditedAt`,
falling back to the published date, never counter/localization updates.

The body extractor whitelists rendered text fields, mirrors synchronous plain
translations and records source-language fallbacks for partially translated
content. Rich inline translations are not trusted before their asynchronous
source-hash validation. Raw HTML/third-party embeds are not serialized as post
text. The graph contains public comment/view counts, not the internal `readCount`
or a misleading LikeAction for mixed reactions.

SSR uses only the current request's loader. In the browser `RouteJsonLd`
subscribes to the active detail query; `getPostRouteSeo` follows the same cached
page as the visible post and suppresses stale data on access/session errors.
Other queries, including live market ticks, do not trigger this subscription.

## Paid content

`post-access.ts` evaluates anonymous public availability from the free-unlock
schedule. Author/purchase access does not make a work free. The page's
`fetchedAt` is passed to both JSON-LD and the rendered paywall boundaries.

- Whole PREMIUM content uses `.post-paid-content`.
- Nonpublic block regions use `.post-paid-block`.
- Public teaser text remains outside the whole-post marker.
- Markers survive loading and are not nested inside another paid region.
- Scheduled public unlock removes the paid marker and `hasPart` declaration.

Paid bodies, purchaser IDs, payments, email addresses and signed/protected file
URLs are not copied into JSON-LD. Public previews and publicly unlocked text may
be included. These rules do not change access control or grant crawlers a bypass.

## Verification

Run `yarn test:seo`. Tests cover the actual SSR head and escaping, route/error
replacement, live-cache changes, language/canonical behavior, public-only fields,
paid-content leakage and matching DOM markers. For deployment verification,
inspect raw HTML, then use Schema.org Validator and Google's Rich Results Test
on the public URL. Valid structured data does not guarantee a rich result.

References: [React Router meta](https://reactrouter.com/how-to/meta),
[Google paywall markup](https://developers.google.com/search/docs/appearance/structured-data/paywalled-content),
[Google discussion/forum markup](https://developers.google.com/search/docs/appearance/structured-data/discussion-forum).
