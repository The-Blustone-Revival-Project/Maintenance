# Contributing

Use Node.js 22.12–24. Run `npm --prefix function ci` and `npm test` from the root.
Keep changes focused on the maintenance-discovery fallback and update the API
documentation with contract changes. Add focused tests for language selection,
request handling and response behavior.

Never commit local settings, device payloads or production credentials. Keep
hosting configuration separate from the API contract and runtime code.
