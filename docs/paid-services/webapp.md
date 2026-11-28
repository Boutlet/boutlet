# Paid services WebApp integration

The first release offers PER_RUN purchases and bounded free trials. Existing paid-section payment/rendering paths are unchanged.

## Routes

- `/services`: approved service catalogue, connected to the Outlet entry when enabled.
- `/services/:serviceId`: seller-defined input, payment and execution in one form. A buyer can also use an available free trial or a previously purchased pass.
- `/services/orders`, `/services/orders/:orderId`: owned orders, deposit confirmation, refund requests, and links to the run and stored results.
- `/services/runs/:runId`: execution state, cancellation request, result link.
- `/services/results`, `/services/results/:resultId`: private execution history and saved results, with links back to the originating order for paid runs. Results have no expiry by default.
- `/services/seller` lists the seller’s services by status. `/services/seller/:serviceId` shows versions, review status, and EMBED/CONSUME permissions.
- `/services/seller/new` opens the three-step registration flow for sale terms, the buyer input schema and preview, and the seller API. The server assigns a unique slug on first save. A seller can save unfinished input in the current browser tab.
- `/services/seller/:serviceId/edit` opens the same workflow for a new version of the service. The service identifier persists across versions.
- `/resources/paid-services/*`: explicit API allowlist proxy. It forwards the authenticated user cookie only to the configured Boutlet API, never seller endpoints; mutations require the trusted public Origin and JSON.

All new pages and resource responses are private/no-store and noindex/nofollow/noarchive for the initial rollout. Result pages suppress analytics and never generate public post read/view side effects. External embeds require explicit user activation. Verified images use result-scoped private signed URLs supplied only after owner checks; expired image URLs refresh the authenticated result without calling the seller. Results use the existing post renderer for approved native blocks, with no raw HTML or nested paid sections/services.

## Block protocol

```markdown
<!-- boutlet:block {"version":1,"type":"paidService","serviceId":"service_1","planId":"plan_1"} -->

[Service](/services/service_1?plan=plan_1)

<!-- boutlet:block:end -->
```

The optional plan ID is a reference only. The block never persists seller API URLs, credentials, prices, buyer entitlement state or private results. Server writes recheck current service approval and the post author's embed permission. Seller suspensions take effect when the card fetches the service again.

## Service curation

Seller registration requires a verified payout wallet. First approval creates the service’s own curation pool and fixes its payout wallet. New orders allocate 7% to this pool when escrow releases the payment. Earlier orders keep the pool captured when the buyer ordered.

The service detail page includes revenue-sharing stakes. Registered wallets can also open confirmed positions from their wallet management page. Post positions link to `/posts/:postId/curation` and service positions link to `/services/:serviceId/curation`, where holders can manage withdrawals and rewards even after the service leaves the catalog.

## Payment integrity

The signed-in buyer posts input and a selected plan to the Server’s `POST /api/x402/services/:serviceId/runs` through the authenticated resource proxy. The form appears when WebApp checkout and the Server’s `directRunEnabled` capability are enabled. Before signing it verifies the quoted network, asset, price, escrow, wallet, request and input commitment, authorization window, EIP-712 type, and deployed escrow’s `depositNonce`.

One signature submits that request for deposit, execution and result storage. The buyer can follow a single progress notification and open the saved result from the service detail or history. Reloading the page restores the account-scoped request ID and polls its status. The browser keeps the signed payload in memory only. While the page is open, it can retransmit the identical signed payload if the server still reports that it awaits payment. A disconnected or reloaded page never requests a new signature during recovery. Canceling the wallet leaves the input editable. Existing single-use passes remain accessible through their orders and the service detail.

## Verification and rollout

Keep all four WebApp `PAID_SERVICES_*_ENABLED` flags false until the Server/Worker release gates pass. Server also requires its separate `PAID_SERVICES_ENABLED=true` admission flag; the UI flags do not activate the backend. Enable catalog and editor only after approval/provider verification is available, then trial, then checkout after an end-to-end GIWA test deposit and release/refund have been verified. Configure `PAID_SERVICES_PUBLIC_ORIGIN` to the actual public authority when a reverse proxy terminates HTTPS.

Run `node --import tsx --test app/lib/paid-services/service.test.ts` and the Server paid-service block tests. Browser acceptance still needs a verified seller endpoint, deployed escrow registry, funded test wallet and Server/Worker connections: an approved service -> post block -> trial; service input -> one wallet signature -> confirmed deposit -> automatic run -> saved result and private replay; order pages display the confirmed refund status. Verify switching accounts cannot load an owned result and a paused provider cannot execute. Disabled flags must not expose an enabled purchase action.

## Operational checks

1. Apply the Server migration and generate each project’s Prisma client during its isolated build; the WebApp schema includes the matching service relations. Do not generate into a shared dependency symlink.
2. Configure the trusted Boutlet API origin and exact public WebApp origin. Test signed session forwarding behind the production proxy and reject foreign Origin/unsigned sessions.
3. Test both EMBED and CONSUME grants, revocation, private/unlisted visibility, and post publishing from a different author. The client picker is not the authorization boundary.
4. Confirm private result re-open and image URL refresh with the seller offline. Confirm another account receives an authorization error, and no result pages enter sitemap, analytics or public post-view counts.
5. During incident response disable checkout/trial admissions first; preserve authenticated order polling and stored result reads. Never ask a buyer to pay again while an order is pending or unknown.
6. Refund dates are shown in the viewer’s time zone. Server enforces the deadline. Approved refund requests still require an on-chain hold/refund confirmation; the UI never reports a financial refund based solely on request acceptance.
