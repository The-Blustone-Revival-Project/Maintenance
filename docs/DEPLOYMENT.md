# Deployment boundaries

**Do not deploy this revision until the operator chooses the deployment method.**
This repository contains no automatic deployment workflow or publishing script.
The deployable Function project is `function/`; it registers just one HTTP route.

The intended role is a maintenance-only standby, with normal discovery handled
by PV. Infrastructure must decide when to select it. No PV forwarding/probing,
Storage fetch or other network dependency runs inside the handler.

## Before replacing the existing shim

- Preserve the current deployment and settings for rollback.
- Account for the old `/shared_secret/Exchange`, `/pv_tracker/RecordInstall`
  and `/pv_tracker/record_check_point` routes. Publishing this project in their
  place removes those functions. Shared-key exchange belongs to Transport;
  existing tracker routing must be handled separately.
- Point the maintenance URL at the existing localized pages in static hosting.
  This repository does not upload, replace or delete those pages.
- Keep the native client's HTTP discovery hop supported where required; retain
  HTTPS to the origin and HTTPS for browser pages. An HTTPS redirect can fail
  in the legacy client. The advertised `pv_url` scheme is independently configured.
- Verify five language variants and `res_ver: 0` with the stock client before
  admitting this fallback to production traffic. Current tests exercise handler
  contracts locally, not native-client acceptance of a deployed revision.

## Hosting considerations

Front Door priority failover requires a meaningful common GET/HEAD health-probe
path on both origins. This one-route Function provides no health endpoint:
GET on discovery returns 405. Settle that probe design before configuring origin
failover; do not point probes at a nonexistent route or assume a POST probe works.

A scale-to-zero Function can still experience cold starts. Removing the old
website does not change that hosting behavior. Decide the hosting plan and test
idle startup and failure recovery separately from code correctness.

Restrict direct origin access appropriately when using Front Door. Avoid request
body/query logging: discovery contains device data. This code stores no request
data and includes no application-level IP counters. Any edge rate limiting and
platform diagnostics/retention are operator configuration.

The runtime dependency is locked in `function/package-lock.json`; use `npm ci`.
Function settings are documented in the README. No shared-secret private key is
needed. Keep local Azure runtime credentials out of Git.
