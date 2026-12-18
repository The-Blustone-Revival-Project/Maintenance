# Security

The maintenance discovery route is intentionally anonymous. It returns only
operator-configured public URLs and a maintenance response. It does not accept
account credentials, negotiate keys or expose account/game data.

Device fields in discovery requests are not stored or logged by this code.
Configure infrastructure diagnostics separately to avoid retaining them.
The handler rejects duplicate form fields and bodies over 64 KiB after reading;
set host/edge size limits too if stricter pre-buffering protection is needed.

Keep Azure credentials and local settings outside Git. Restrict direct Function
origin access when routing through Front Door. If a credential is exposed, revoke
or rotate it; removing the file does not erase its history.
