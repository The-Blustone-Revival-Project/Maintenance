# Changelog

## 1.0.0

- Maintenance discovery at `POST /launcher/GetBaseInfo` using the PV response
  contract, maintenance code `1002` and resource version `0`.
- Localized maintenance links for English, Korean, Japanese, Simplified Chinese
  and Traditional Chinese, with in-game language preference and locale fallback.
- Configurable native API origin, HTTPS page locations and country code.
- Request validation, generic configuration errors and no-store responses.
- Focused contract tests and a Function source package with SHA-256 checksums.
