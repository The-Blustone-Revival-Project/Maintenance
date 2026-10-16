# Deployment guide

This project intentionally does not include a production runbook. The guidance
below describes the required components and security boundaries without exposing
resource names, subscription details, DNS records, workstation paths, or release
procedures from any particular environment.

## Architecture

A typical deployment contains:

1. Static HTTPS hosting for the contents of `dist/`.
2. A Node.js Azure Function App for the project in `function/`.
3. An optional reverse proxy or CDN that exposes only the required Function
   routes and serves as the public security boundary.

The static site and Function App may be deployed independently.

## Prerequisites

- Node.js 22.12 or later (but earlier than Node.js 25)
- npm
- Azure Functions Core Tools v4, with `func` available on `PATH`
- An Azure account and an authenticated Azure CLI session
- Permissions to create or update the selected hosting resources

Install dependencies and validate the repository before deployment:

```sh
npm ci
npm --prefix function ci
npm run check
```

## Static site

Build the site:

```sh
npm run build
```

Upload the contents of `dist/` to an HTTPS-capable static host. Configure
`index.html` as the default document. The build also emits stable localized
documents under `en/`, `ja/`, `ko/`, `zh-CN/`, and `zh-TW/`.

Recommended cache policy:

- `assets/*`: long-lived immutable caching; filenames contain content hashes.
- HTML and `config.json`: revalidate on each request or use a short cache lifetime.

Upload new fingerprinted assets before the HTML documents that reference them.
Remove obsolete assets only after the new release is available.

## Function App configuration

Deploy the `function/` directory to a Node.js Azure Function App. The helper
command wraps Azure Functions Core Tools:

```sh
npm run deploy:function -- <function-app-name>
```

Configure these application settings through the hosting platform or a secret
manager, never in source control:

| Setting | Sensitive | Purpose |
| --- | --- | --- |
| `MAINTENANCE_SITE_BASE_URL` | No | HTTPS base URL of the deployed static site. |
| `PV_SERVICE_URL` | No | HTTPS URL returned in the launcher's `pv_url` field. |
| `SHARED_SECRET_PRIVATE_KEY` | **Yes** | Canonical Base64URL P-384 private scalar that decodes to exactly 48 bytes. |
| `RATE_LIMIT_WINDOW_SECONDS` | No | Per-instance rate-limit window. Default: `60`. |
| `API_RATE_LIMIT` | No | Total requests across all Function routes per client/window. Default: `30`. |

Generate the P-384 scalar in an approved secure environment. Store it in the
platform's secret store, restrict who can read it, and establish a rotation
procedure. Do not copy a production value into `local.settings.json`, shell
history, documentation, issue trackers, or CI logs.

## Reverse proxy or CDN

If a public edge service is used, forward only these paths to the Function App:

- `/launcher/GetBaseInfo`
- `/shared_secret/Exchange`
- `/pv_tracker/RecordInstall`
- `/pv_tracker/record_check_point`

Do not create a catch-all Function route unless it is an intentional design
decision. Preserve request methods and binary response bodies. Use HTTPS for the
client-to-edge and edge-to-origin hops.

The routes are anonymous for legacy compatibility. The Function code applies a
fixed-window limiter keyed by the Azure client-IP header, then the first address
in `X-Forwarded-For`. All four routes share one counter per client, so a normal
sequence of calls consumes from the same allowance. It returns `429 Too Many
Requests` with `Retry-After` when the shared limit is exceeded.

This limiter is defense in depth, not the authoritative public control. Each
scaled Function host has its own in-memory counters, and counters reset when a
host restarts. Its client-IP headers are also most trustworthy when requests
arrive through the expected Azure proxy chain.

The in-code limiter runs only after a request has reached a Function host. It can
avoid the handler's more expensive work, but it should not be treated as a
pre-invocation billing control. Configure an Azure Front Door WAF rate-limit
custom rule in prevention mode to block excessive requests at the edge before
they are forwarded to the Function origin. Match the four documented paths in a
single rule so they share one edge allowance. A starting threshold of 30 requests
per client per minute mirrors the application setting.

Front Door WAF uses the client's socket IP and a fixed one- or five-minute
window. Microsoft notes that low thresholds—especially below roughly 200
requests per minute—can be exceeded slightly while counters synchronize across
Front Door servers. Therefore, 30 is a useful protective target rather than a
mathematically exact global ceiling.

Start WAF rules with the `Log` action, review legitimate traffic, then switch
them to the `Block` action. The per-instance Function limit remains useful as a
second layer. Configure the WAF policy's blocked response as HTTP 429 if clients
should distinguish throttling from other blocks.

Do not use `Origin`, `Referer`, or CORS as an abuse filter for these endpoints.
The legacy client is not a browser, those headers can be absent or forged, and
there is no universal list of abusive origins worth hard-coding. Avoid logging
request bodies for the key-exchange endpoint.

Without an origin-access restriction, the public Function hostname remains a
possible Front Door bypass path. That is an accepted tradeoff in this guide, not
something an `Origin` allowlist would solve. Monitor direct Function traffic and
revisit network-level origin isolation if bypass abuse becomes material.

## Cost controls

No single setting in this design is a guaranteed hard dollar cap:

- The in-code limiter executes after the request reaches Azure Functions.
- Front Door WAF blocks before the Function origin, but Front Door and WAF have
  their own service charges, and distributed low-threshold enforcement can allow
  a small overrun.
- Azure Cost Management budgets generate notifications or automation events;
  Microsoft states that they do not stop resources or consumption. Cost data can
  also arrive hours after usage occurs.
- A Function hosting plan's maximum-instance setting limits horizontal scale and
  can reduce the rate at which compute cost grows, but accepted requests still
  execute and other service charges remain. It is a capacity safeguard, not a
  currency-denominated cap.

For cost defense, combine the edge WAF rule, the application limiter, a
conservative maximum instance count appropriate to the selected hosting plan,
Azure Monitor alerts, and Cost Management budget alerts. If an actual hard stop
is required, it must be implemented as deliberate automation that disables or
restricts resources, with careful consideration of alert and cost-data delay.

Hosting-plan controls differ. Flex Consumption supports a configurable maximum
instance count, while Premium, Dedicated, legacy Consumption, and Container Apps
use their own scaling controls and limits. Confirm the selected plan's current
setting before deployment rather than copying a value from this generic guide.

## Monitoring and alerts

Yes—Azure Monitor alerts are the normal operational layer. Enable Application
Insights for the Function App and diagnostic logging for Front Door/WAF, then
create Azure Monitor alert rules and connect them to an action group.

Recommended starting alerts include:

- Function `Http5xx` above the normal baseline.
- Function `HttpResponseTime` above the expected latency for several minutes.
- A log-query alert for sustained Function HTTP 429 responses.
- Front Door origin health falling below the expected healthy percentage.
- Front Door/WAF blocked-request or rate-limit matches increasing sharply.
- Function execution failures, restarts, or unusual request-volume changes.

Tune thresholds after observing normal traffic. Alerts should identify a
sustained operational problem rather than page on isolated client errors.

## Release verification

After deployment, verify:

1. Every localized page loads over HTTPS and references the current assets.
2. `config.json` is reachable and has the expected public configuration.
3. `GetBaseInfo` selects the expected locale and returns HTTPS URLs.
4. The exchange route returns a 120-byte `application/octet-stream` body and the
   expected response headers for a known non-production test key.
5. Both tracker compatibility routes return an empty `200 OK` response.
6. An unrelated path is not forwarded to the Function App.

Keep environment-specific hostnames, resource identifiers, DNS instructions,
subscription information, and rollback procedures in a private operations
repository or restricted runbook.