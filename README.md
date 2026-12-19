# Blustone Maintenance

A small Azure Function that directs the Blustone native client to a localized
maintenance page when the main service is unavailable.

**One route: `/launcher/GetBaseInfo`.** Native clients POST; a valid request receives HTTP 200,
outer `result_code: 1002`, `state: 1` and `res_ver: 0`. The response links to
maintenance pages hosted separately.

GET on the same route is a small readiness contract for infrastructure health
probes: HTTP 200 with `{"status":"ok"}` when the configured maintenance response
can be built, otherwise HTTP 503. It does not return discovery data. Current main
adds this probe support after the v1.0.0 release; the release tag is unchanged.

Normal discovery is handled by Platform-V. Infrastructure selects this standby
endpoint when needed; the Function returns the maintenance response directly.

## Develop and test

Use Node.js 22.12–24 and npm. From the repository root:

```sh
npm --prefix function ci
npm test
```

To run locally, install Azure Functions Core Tools v4, copy
`function/local.settings.example.json` to `function/local.settings.json`, and
configure non-production URLs. Start the host with `func start` from `function/`.
The example storage setting requires a running local storage emulator.

## Configure

| Setting | Purpose |
| --- | --- |
| `PV_SERVICE_URL` | Advertised native PV origin; HTTP or HTTPS. Use the scheme supported by the target client. |
| `PV_WEB_BASE_URL` | HTTPS base URL for existing account pages. |
| `MAINTENANCE_SITE_BASE_URL` | HTTPS page root; the Function appends `<language>/maintenance.html`. May include a storage release prefix. |
| `COUNTRY_CODE` | Response country code; defaults to `US`. |

The response follows the PV maintenance contract, with resource version fixed
to **zero** so the client does not start a resource update.
In-game `lang` takes precedence over device `locale`; missing/unknown language
falls back to English. See [the API contract](docs/API.md).

## Release package

GitHub releases include a Function source package and SHA-256 checksums. Extract
the package and run `npm ci --omit=dev` in its directory to install the locked
runtime dependencies. The package contains `host.json` at its root and can be
used with your preferred Azure Functions deployment workflow.

See [hosting and deployment](docs/DEPLOYMENT.md) for configuration, routing and
verification guidance.

Licensed under [GPL-3.0-only](LICENSE).
