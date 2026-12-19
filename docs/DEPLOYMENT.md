# Hosting and deployment

The Function project is `function/`. It serves `POST /launcher/GetBaseInfo` and
returns maintenance information without contacting another service. Host the
localized maintenance pages separately and configure their base URL.

## Prepare the application

Use Node.js 22.12–24 with Azure Functions runtime v4. From a source checkout,
install dependencies and run the checks:

```sh
npm --prefix function ci
npm test
```

The release's `blustone-maintenance-1.0.0-function.zip` contains the same Function
source with `host.json` at the archive root, plus documentation and the license.
Verify its SHA-256 checksum, extract it to an empty directory and run:

```sh
npm ci --omit=dev
```

Dependencies are deliberately installed from the lockfile rather than bundled
in the source package. Use the resulting project with your chosen deployment
workflow, or let a configured remote build install the dependencies. Any ZIP
deployment must retain `host.json` at the package root.

Configure `PV_SERVICE_URL`, `PV_WEB_BASE_URL`, `MAINTENANCE_SITE_BASE_URL` and
optionally `COUNTRY_CODE` as Function App settings; their meanings are in the
[README](../README.md). Azure runtime storage/identity settings depend on the
hosting plan. `local.settings.example.json` is for local development; configure
cloud settings through Azure rather than uploading local credentials.

## Routing

Route the discovery POST to this Function when maintenance fallback is required.
Preserve the native client's HTTP access where needed, HTTPS to the origin,
and HTTPS for browser pages. A client-facing HTTPS redirect can fail in the legacy
client. The advertised native `pv_url` scheme is independently configurable.

For Front Door priority failover, put the primary discovery service and this
Function in the same discovery-only origin group, with primary priority 1 and
fallback priority 2. Use **GET `/launcher/GetBaseInfo`** as their shared health
probe: both must return HTTP 200 only when their own discovery dependency is
ready. In this Function, GET constructs and validates the configured maintenance
response without returning it; failure returns HTTP 503. Native discovery remains
POST. No additional function registration is needed. Keep caching disabled and
verify origin host headers, certificate validation, failure and automatic recovery.

Scale-to-zero hosting can introduce cold-start latency. Choose hosting capacity
and evaluate idle startup against the client's timeout. Keep the handler's
maintenance response available independently of the main service VM.

## Verification and operations

Verify all five language variants and `res_ver: 0` with the native client. Check
the linked pages and their resources, then exercise origin failure and recovery
through the chosen routing arrangement. Local contract tests are available via
`npm test`.

Keep the previous application package and configuration for rollback. Restrict
direct origin access as appropriate. Configure request-size limits, rate limits
and diagnostics at the host or edge. Avoid request body/query logging because
discovery can include device data; the Function itself does not retain it.
