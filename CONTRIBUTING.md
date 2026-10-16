# Contributing

## Development setup

Use Node.js 22.12 or later (but earlier than Node.js 25).
Install Azure Functions Core Tools v4 if you need to run or publish the Function
App; the `func` executable must be available on `PATH`.

```sh
npm ci
npm --prefix function ci
npx playwright install chromium
```

Copy `function/local.settings.example.json` to
`function/local.settings.json` only when local Function execution is needed.
Use non-production values. The local settings file is ignored by Git.

## Validation

Run the complete validation suite before submitting a change:

```sh
npm run check
```

Generated files under `dist/`, `test-results/`, and `playwright-report/` should
not be committed.

## Change guidelines

- Keep localized text in `src/languages.js`.
- Keep public runtime configuration in `public/config.json`.
- Update `docs/API.md` when an endpoint contract changes.
- Add or update tests for behavior changes.
- Do not include environment-specific deployment details or secrets in code,
  documentation, fixtures, or test output.