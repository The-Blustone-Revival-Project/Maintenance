# Blustone Maintenance

A single Azure Function that tells the Blustone native client the service is
under maintenance. It is a standby discovery endpoint, independent of the PV VM.

**One route: `POST /launcher/GetBaseInfo`.** A valid request receives HTTP 200,
outer `result_code: 1002`, `state: 1` and `res_ver: 0`. The response links to
maintenance pages hosted elsewhere. There are no website assets, frontend build,
shared-secret exchange, tracker handlers, database or application credentials.

Normal discovery remains with Platform-V. This Function does not forward to PV,
monitor it or select when to fail over; routing belongs to infrastructure.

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

These are URLs/settings, not credentials. The response shape matches the current
PV maintenance contract, with resource version deliberately fixed to **zero**.
In-game `lang` takes precedence over device `locale`; missing/unknown language
falls back to English. See [the API contract](docs/API.md).

## Deployment status

This revision is **source only and has not been deployed**. The deployment method
is pending an operator decision; previous automatic publishing helpers were
removed. See [deployment boundaries](docs/DEPLOYMENT.md) before replacing the old
four-function deployment. Simplifying code does not eliminate Functions cold starts.

Licensed under [GPL-3.0-only](LICENSE). The former website and compatibility
functions remain available in Git history.
