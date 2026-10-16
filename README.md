# Platform-V maintenance shim

This project is the maintenance shim for the Platform-V service. It provides a
localized static maintenance page built with Vite and an Azure Functions
compatibility API that legacy Platform-V clients can call while the primary
service is unavailable.

The frontend supports English, Japanese, Korean, Simplified Chinese, and
Traditional Chinese. Production builds fingerprint JavaScript, CSS, and image
assets while keeping HTML and `config.json` at stable paths.

## Repository layout

```text
.
├── docs/                    Public API and generic deployment documentation
├── function/                Node.js Azure Functions project
│   ├── src/                 Handlers, protocol logic, and route registrations
│   └── test/                Function unit tests
├── public/                  Public runtime configuration copied by Vite
├── scripts/                 Local Function and publishing helpers
├── src/                     Frontend source, translations, styles, and artwork
├── tests/                   Playwright browser tests
├── index.html               Frontend document template
└── vite.config.js           Build and localized-page generation
```

Generated directories such as `dist/`, `test-results/`, and
`playwright-report/` are intentionally excluded from source control.

## Requirements

- Node.js 22.12 or later, but earlier than Node.js 25
- npm
- Azure Functions Core Tools v4 (for local Function execution and publishing)

## Setup

```sh
npm ci
npm --prefix function ci
npx playwright install chromium
```

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run build` | Create the static production build in `dist/`. |
| `npm run preview` | Preview the production build. |
| `npm run start:function` | Start the Function App with Azure Functions Core Tools. |
| `npm run deploy:function -- <name>` | Publish `function/` to an existing Function App. |
| `npm test` | Run Playwright browser tests. |
| `npm run test:function` | Run Function unit tests. |
| `npm run test:deploy` | Run deployment-helper unit tests. |
| `npm run test:all` | Run all test suites. |
| `npm run check` | Build and run all test suites. |

## Frontend configuration

Edit `public/config.json` to control:

- countdown or count-up mode
- target date
- background animation speed
- community link
- optional promotional links

This file is copied to `dist/config.json` without fingerprinting so public
configuration can change independently of compiled assets. Do not place secrets
in it; every browser user can read it.

Set `community.url` to the public Discord invite or community page for a
deployment. Leave it empty to hide the community button. The repository does not
ship with a deployment-specific invite URL.

`npm run build` emits:

- `dist/index.html` as the English fallback
- `dist/en/index.html`
- `dist/ja/index.html`
- `dist/ko/index.html`
- `dist/zh-CN/index.html`
- `dist/zh-TW/index.html`

Page language is determined by the URL rather than the browser locale.

## Function configuration

Copy `function/local.settings.example.json` to
`function/local.settings.json` for local development and replace every
placeholder with a **non-production** value.

| Setting | Description |
| --- | --- |
| `MAINTENANCE_SITE_BASE_URL` | HTTPS base URL that hosts the built maintenance site. |
| `PV_SERVICE_URL` | HTTPS value returned in the launcher response's `pv_url` field. |
| `SHARED_SECRET_PRIVATE_KEY` | Sensitive Base64URL P-384 private scalar that decodes to 48 bytes. |
| `RATE_LIMIT_WINDOW_SECONDS` | Per-instance rate-limit window; defaults to 60 seconds. |
| `API_RATE_LIMIT` | Total requests across all Function routes per client and window; defaults to 30. |

`function/local.settings.json` is ignored by Git. Production values should live
in the deployment platform's secret store.

The Function App provides these legacy-compatible routes:

- `GET|POST /launcher/GetBaseInfo`
- `POST /shared_secret/Exchange`
- `POST /pv_tracker/RecordInstall`
- `POST /pv_tracker/record_check_point`

The code includes a shared per-instance, per-client rate limiter as defense in
depth. All four routes consume from the same allowance of 30 requests per minute
by default.
Use Azure Front Door WAF or another distributed gateway for the authoritative
public limit because scaled Function hosts do not share in-memory counters.

See [the API reference](docs/API.md) for payload details and
[the deployment guide](docs/DEPLOYMENT.md) for environment-neutral guidance.

## Security

Read [SECURITY.md](SECURITY.md) before publishing or deploying this project.
In particular, run a dedicated secret scanner and inspect ignored local files;
ignore rules prevent new commits but do not remove data from existing Git history.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, validation, and change
guidelines.

## License

Licensed under the [GNU General Public License version 3](LICENSE).

See [ASSETS.md](ASSETS.md) for the provenance of the generated artwork.
