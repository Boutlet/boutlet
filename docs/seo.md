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
| Home                                                                  | CollectionPage + MobileApplication and WebApplication        |
| Explore, channel directory/detail, Crypto Prices                      | CollectionPage                                               |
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

## Application metadata

`app/lib/seo/mobile-app.ts` holds the shared public app identity, App Store ID
`6809626044`, Android package `io.boutlet.app`, store URLs and image URLs. The footer uses these same store URLs. Public image assets
are `/boutlet-app-icon.png` (1024 x 1024), `/android-chrome-512x512.png`
(512 x 512, organization logo) and `/apple-touch-icon.png` (180 x 180).

`PageSeo` owns the HTML application metadata alongside the existing page tags.
Public indexable pages include the Apple Smart App Banner with
`app-id=6809626044` only. It has no `app-argument`: content URLs are not supported
native entry points yet. Private, nonindexable and unavailable pages suppress
these application tags. The same eligible `PageSeo` render includes the
`apple-touch-icon` link; it is not a global root link. No second application
metadata renderer or root application JSON-LD script is added.

Only the four home entries (`/`, `/en`, `/ja`, `/ko`) advertise App Links.
`al:ios:url` and `al:android:url` both use `boutlet://`, with the shared store ID,
package and app name. `al:web:url` uses that entry's canonical HTTPS URL, and
`al:web:should_fallback` is `true`. Query parameters and fragments do not enter
this fallback. These tags advertise root launch, not a mapping from a web page
to a native content screen.

The existing home graph contains the full `MobileApplication` and
`WebApplication` nodes. Other routes retain their existing content graphs rather
than repeating the full app descriptions. App entities use stable IDs independent
of the home language: the Organization keeps
`https://www.boutlet.io/#organization`, the mobile app uses
`https://www.boutlet.app/#mobile-application`, and the web app uses
`https://www.boutlet.io/#web-application`. The Organization logo uses its own
public image rather than the generic Open Graph fallback. App nodes declare
verified identity, supported operating systems and store installation URLs;
ratings, prices, app language support and store descriptions are not inferred.
The existing canonical, reciprocal hreflang, article and noindex policies remain
in force. These nodes describe the applications; they do not claim eligibility
for Google's Software App rich result. That result requires a price offer and a
rating/review, which must not be fabricated just to complete the markup. See the
[Google Software App guidelines](https://developers.google.com/search/docs/appearance/structured-data/software-app).

This change is limited to WebApp metadata, shared footer store links and public
images. The mobile app, Server and introduction site are not changed. Existing
HTTPS native associations cover email authentication at `/app/auth/email`;
there is no confirmed general content Universal Link or Android App Link mapping.
Content deep links require a later native routing change, association/path
configuration and verification of the production binaries and association responses.

## Post policy

`buildPostSeoData` is the shared projection used by normal metadata and JSON-LD.
It uses the same public localization policy as SSR, feed navigation and the
Server sitemap:

- `/posts/:id` is the original-content, self-canonical x-default entry.
  Its body, title, metadata and JSON-LD always use the actual source, independent
  of cookies, Accept-Language or the default UI language. Its canonical,
  OG/Twitter URL and JSON-LD page/work IDs keep the base address.
  Feed and related-post links use a language suffix only when a current, complete
  translation exists for the reader's UI language. Otherwise they use this base
  address. Feed original/translation toggles change only the current preview;
  they never change the detail destination. Copied post links use the base address.
- `/posts/:id/:lang` is self-canonical for its actual source language or a complete
  translation. Source languages include en/es/fr/de/ru/ko/ja/zh; translated UI
  targets are en/ja/ko. UNKNOWN/OTHER are never relabeled as English.
- An unavailable en/ja/ko translation returns 302 to the neutral post address.
  Unsupported locale values return 404. Valid locale case/region aliases return
  308 to the normalized suffix.
- Alternate links include self, actual source and complete translations, plus
  x-default. Nonindexable and language-neutral posts advertise no language alternatives.
- Language-neutral posts retain their stored source language but have no body locale.
  Former valid language suffixes return a non-cacheable 302 to `/posts/:id`, since
  editing the post may introduce text later. Thin/missing documents or locked paid
  bodies are never classified as neutral merely because public text is absent.
  Only visible authored text matters; hidden carousel captions and filenames do not.
- Post URL suffixes select content only. Common UI language follows saved preferences,
  browser language and English default. SEO fallback copy follows the content locale
  (English for neutral/unknown content), so UI settings cannot change a suffix URL
  title/description or structured data.
- `translationOfWork` and `workTranslation` reference the corresponding `#post`
  entities and agree with the canonical/hreflang set.
- Completeness requires title/preview where present and every publicly rendered
  translatable body field. Stale versions/source text/hashes invalidate a
  translation. Purchased-only text never changes public discovery.

A real title becomes the full headline. A title synthesized for the browser tab
is not used as an untitled NOTE's headline. Only stable public post images enter
the work node; the generic site image remains available for OG/Twitter fallback.
The published date is `publishedAt`; the modified date uses `lastEditedAt`,
falling back to the published date, never counter/localization updates.

The body extractor whitelists rendered text fields and mirrors synchronous plain
and rich translations. Rich inline data is validated synchronously against the
source hash and protected link/mention/code structure, so SSR and client output
agree from the first render. Incomplete translations are not separate SEO
variants. Hidden carousel captions are not serialized as visible post text. Raw HTML/third-party embeds are not serialized as post
text. The graph contains public comment/view counts, not the internal `readCount`
or a misleading LikeAction for mixed reactions.

SSR uses only the current request's loader. In the browser `RouteJsonLd`
subscribes to the active detail query; `getPostRouteSeo` follows the same cached
page as the visible post and suppresses stale data on access/session errors.
Other queries, including live market ticks, do not trigger this subscription.

## Site language URLs

Normal site navigation uses neutral addresses: `/`, `/explore`, `/channels`,
`/markets` and their neutral detail paths. Optional `/en`, `/ja`, `/ko` aliases
remain supported for explicitly requested language versions and SEO metadata.
Neutral URLs negotiate the saved preference, browser language and English default.
An explicit site locale URL selects that page's UI language and is never redirected
based on a cookie or guessed visitor language. Exact localized home entries
(`/en`, `/ja`, `/ko`) also save the signed language cookie, so subsequent neutral
pages retain that preference. This applies to both document and client data
requests, including navigation to a cached home feed. Other localized pages and
post suffixes do not change the saved preference; post suffixes select only the body.

`site-path.ts` and `site-seo.ts` share routing/canonical rules. The neutral home
`/` is self-canonical and remains the x-default entry, regardless of its negotiated
display language. Its canonical, OG/Twitter URLs and JSON-LD page URL/ID stay at
`/`, while metadata copy and graph `inLanguage` follow the rendered language.
Explicit `/en`, `/ja`, `/ko` homes remain self-canonical for their URL language.
The home route passes its actual pathname so an explicit home never inherits the
neutral home's identity. All four homes carry the same reciprocal language links.
Other neutral public paths are also self-canonical; explicit localized public
pages remain self-canonical. The reciprocal language alternatives are maintained
in metadata and JSON-LD retains the rendered language. Query/fragment state is
excluded. `PageSeo` and JSON-LD agree on the actual entry URL and language.
Search/watchlist/private pages suppress alternates and content graphs. Legal pages
keep `/terms/:lang` and `/privacy/:lang` suffixes.
Personal/profile routes retain their existing URL policy.

The document HTML language follows the common UI language. Post prose, titles,
visible captions and TOC headings declare their own effective content language.
Comments, controls and related-post cards retain the UI language. An explicit
post suffix never overrides the global UI preference. Post language versions remain
accessible through their URLs; there is no body-language selector in the post UI.
The translation notice switches translated/original content locally without
changing the address. Detail-page state starts from the explicit URL language,
or the original on a base URL, and does not inherit the feed's original-view
preference; body and TOC switch together.

Language controls are setting buttons in the shared footer and menu. Footer
choices save the global preference and navigate to `/`; menu choices keep the
current neutral page. On an explicitly requested post language URL, changing the
UI preference preserves that body suffix. Header logo, site navigation,
native tabs, notifications and copied post links generate neutral URLs. Feed and
related-post navigation uses supported translated post suffixes as described above. List and
market requests carry
`X-Boutlet-Language`; the Server validates it as en/ja/ko and keeps authentication
session-derived. A list cache from another language is not reused.

## Server sitemap

The AEO pages sitemap includes only the localized home entries: `/en`, `/ja`, `/ko`.
The neutral home `/` is excluded from this sitemap; its canonical and language metadata remain unchanged.
Explore, channel directory/detail and market directory use their neutral addresses.
Translated legal documents retain their existing language suffixes. The static
catalog contains 12 URLs (three localized homes, three directories and six legal documents).

Every indexable post includes `/posts/:id`. If at least one current, complete
public i18n translation exists, the actual source and all complete translated
suffix URLs are also included. Posts without complete translations, unknown-source
posts without translations and language-neutral media posts include only the base
address. The sitemap never invents an English source from a default UI language.
Indexability excludes inactive/deleted authors and link-only/private/inactive
channels; SSR and detail API expose the same computed `publicIndexable` flag.
The catalog cache version is `v9`, so older localized catalogs are not reused.

Post and channel XML files split at 50,000 actual URLs, independently of the
number of database rows. The index includes every generated chunk. Redis stores
one generation manifest after all of its chunks exist. Missing/invalid pages
return 404; the old `channels.xml` alias remains available.

Publish/edit/delete and channel/account changes invalidate the catalog. External
localization worker changes are checked through a revision cache (at most 60
seconds), with expiry bounded by the next scheduled public unlock. HTTP sitemap
cache adds up to another 60 seconds. `lastmod` uses publication/edit/localization
or public-unlock dates rather than engagement counter changes. The neutral post
entry retains source modification dates; translation-only updates affect the
explicit translated entries, rather than the original-content base address.
Locked premium bodies are not queried by sitemap generation.

Deploy the Server header support and sitemap changes before or together with
WebApp. No database migration is needed. After deployment, inspect public raw
HTML and submit `/sitemap.xml` in Search Console; check representative source,
translated, missing-translation and paid pages with URL Inspection.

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

Internationalization references: [Google multilingual sites](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites),
[Google localized versions](https://developers.google.com/search/docs/specialty/international/localized-versions).

## Documentation

WebApp owns `/docs/sitemap.xml` using the same compiled Markdown metadata as
HTML SEO and structured data. Server's root sitemap index references it and
excludes this resource and its router aliases from account/visitor session
processing. Deploy WebApp before the Server index update. The production origin
in WebApp and Server's `BASE_URL` must both be `https://www.boutlet.io`.

Each real `/docs/en/:slug`, `/docs/ja/:slug` and `/docs/ko/:slug` is self-canonical.
The actual translations share reciprocal hreflang links, with English also the
`x-default`. English is the original work; translated TechArticle nodes reference
it through `translationOfWork`. The original lists `workTranslation`. JSON-LD
uses the same canonical URL and dates as meta and sitemap. Search, raw Markdown,
redirects and missing translations are not sitemap entries. Public `preview`
guides remain indexable. The raw Markdown response retains its HTTP canonical
link to the HTML document.

`/docs` retains private language negotiation and a 302. Explicit locale indexes
and existing document path aliases normalize with 308 while preserving queries.
Sitemap single-fetch, encoded and case aliases normalize before personalized
root loading. No authentication, currency lookup or document shell is needed to
serve the XML. ETag validates the complete XML, including added/removed languages;
aggregate `Last-Modified`/If-Modified-Since is deliberately not used because a
maximum document date cannot reliably date changes to sitemap membership.

Each language file persists its own UTC `updatedAt`, used in `<lastmod>`,
`article:modified_time`, TechArticle/WebPage `dateModified` and the visible
localized `<time>`. Initial values were derived from independently checked Git
content history; unverified publication times are omitted. Build/deploy/request
and filesystem timestamps never become content modification dates.

`yarn docs:check` validates the persisted content/date snapshot and future dates.
Content, rendered example and local media changes require explicit verified
revision recording; see [date maintenance](../scripts/DOCS-DATES.md). Run
`yarn test:docs` for canonical/cluster/date/SSR/router/cache regressions and
`yarn docs:verify-bundles` after a production build to verify the Markdown corpus
and editor are absent from unrelated browser bundles.
