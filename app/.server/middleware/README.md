# Request context

`root.tsx` registers `requestContextMiddleware`. In server route loaders/actions:

```ts
import { getRequestContext } from '~/.server/lib/request-context';
import type { Route } from './+types/page';

export async function loader({ context }: Route.LoaderArgs) {
  const ctx = getRequestContext(context);
  const [user, t] = await Promise.all([
    ctx.getUser(),
    ctx.localize('error'), // Replace with the page's registered namespace.
  ]);

  const language = ctx.getLanguage();
  const theme = ctx.getTheme();
  const currency = ctx.getCurrency();
  // Pass only the required values into domain services.
  return { user, t, language, theme, currency };
}
```

## Lifetime and cost

- Middleware creates accessors without awaiting user or dictionary I/O. Unrelated
  loader work can run in parallel. Access only the data the handler needs.
- One context belongs to one HTTP request. Root/child loaders share its pending
  user lookup, including `null` results and failures. New navigations, fetchers,
  and the separate POST/GET of a SPA submission receive fresh contexts.
- The Cookie header is parsed at most once. Each accessed cookie signature and
  the browser language are resolved at most once, even for invalid/missing values.
- No user cookie means no Redis/DB lookup. Missing sessions skip the user query.
  User queries retain the `isActive` check. Dependency errors propagate.
- Locale dictionaries are static, process-cached by language and namespace set;
  concurrent loads/merges share promises. Failed loads are evicted for retry.
  Treat returned dictionaries as read-only.
- Context stays on the server. Root loader still returns the values needed by
  UI consumers of `useRootLoaderData()`.

Use this API instead of `languageCookie(request)`, `themeCookie(request)`,
`currencyCookie(request)`, or `getUserSessionData(request)` in route handlers.
Those compatibility helpers are for non-router callers and do not share caches.

## Preferences and mutations

`getLanguage()` uses normalized `params.langOrSlug`, then the language cookie,
then `Accept-Language` and the configured default. A non-locale channel slug is
ignored. Existing URL locale normalization/fallback behavior is preserved.
Currency fallback uses `Accept-Language`, independently of URL/language cookie.
Unset/invalid theme returns `null`; the browser can select its preferred theme.
The code highlighter already emits both themes in one HTML result.

After validating an action's input, use `ctx.setLanguage(value)`,
`ctx.setTheme(value)`, or `ctx.setCurrency(value)`. Each returns a serialized
`Set-Cookie` header and updates this request without reading the old cookie:

```ts
return new Response(null, {
  headers: { 'Set-Cookie': ctx.setTheme(theme) },
});
```

Subsequent document POST loaders see the new value. Language changes select the
new dictionary, while an explicit URL language still takes priority. Append
multiple Set-Cookie headers rather than overwriting them when setting several.
SPA revalidation reads the updated browser cookies in a new context.

Authentication actions must persist their own session/cookie changes. If loaders
will run in the same request, call `ctx.setUser(updatedUser)` or `ctx.setUser(null)`
afterward. This only replaces the request snapshot; it does not log a user in/out.

## Protected routes

Root middleware provides optional authentication and never redirects. Apply
guards to the appropriate route subtree, with the response policy that fits it:

```ts
export const middleware: Route.MiddlewareFunction[] = [
  async ({ context }) => {
    const user = await getRequestContext(context).getUser();
    if (!user) throw new Response('Unauthorized', { status: 401 });
  },
];
```

Descendant loaders reuse the lookup, and still enforce resource ownership or
membership where needed. Server middleware runs only on server requests; a
client navigation with no data request does not perform a new server auth check.

Run `yarn test:request-context` for cookie, locale, request isolation, real router
middleware, resource action, and document POST revalidation coverage.
