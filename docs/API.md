# Maintenance discovery API

`POST /launcher/GetBaseInfo`, anonymous, form URL-encoded. No encryption envelope
or authentication token is required for discovery. GET is reserved for the readiness contract described below.

Both methods include `X-Blustone-Discovery-Origin: maintenance-function` for
origin/failover diagnostics. This header does not change the native payload.

| Request field | Behavior |
| --- | --- |
| `app_code` | Must be `_SR`. |
| `lang` | In-game language, preferred over `locale`. |
| `locale` | Device language fallback when `lang` is empty or absent. |
| `res_ver` | Ignored; the maintenance response always returns zero. |
| Other device/version fields | Accepted, unused and not logged or retained by this code. |

Languages: `en`, `ko`, `ja`, `zh`/`zh-CN`/`zh-Hans`,
`zh-hant`/`zh-TW`/`zh-Hant`; region-style locale values such as `ja_JP` also work.
The returned page directories are `en`, `ko`, `ja`, `zh-CN`, `zh-TW`.

Example request:

```sh
curl -H 'Content-Type: application/x-www-form-urlencoded' \
  --data 'app_code=_SR&lang=ja&res_ver=123' \
  http://localhost:7071/launcher/GetBaseInfo
```

Example response with the example settings (HTTP 200):

```json
{
  "result_code": 1002,
  "ret_data": {
    "app_srv_list": [],
    "app_srv_name_list": [],
    "auto_login": 1,
    "client_option": [],
    "country_code": "US",
    "forced_update": 0,
    "hash_tag": [],
    "pv_url": "http://api.example.com",
    "res_ver": 0,
    "sns_list": [0],
    "state": 1,
    "url_list": [
      {"url_key": "_SR", "address": "https://pages.example.com", "param_format": ""},
      {"url_key": "Main", "address": "https://pages.example.com", "param_format": ""},
      {"url_key": "auth", "address": "https://pages.example.com", "param_format": ""},
      {"url_key": "maintenance", "address": "https://pages.example.com/ja/maintenance.html", "param_format": ""},
      {"url_key": "email_login", "address": "https://pages.example.com/ja/login.html", "param_format": "?app_code=%s&market=%d&lang=%s"}
    ]
  }
}
```

Responses carry `Cache-Control: no-store`. The outer `result_code: 1002`
instructs the client to display maintenance. `state: 1` identifies maintenance,
and `res_ver: 0` prevents a resource update. The URL list supplies the existing
PV page locations; account operations remain with the account service.

Malformed forms, wrong app codes and unsupported content types return HTTP 200
with `{"result_code":2,"ret_data":{}}`. Duplicate form keys and NUL values are
rejected. Bodies over 64 KiB return HTTP 413. Other methods return HTTP 405;
the Functions host can reject them before the handler. Invalid URL configuration
returns a generic HTTP 500 without exposing settings or request contents.

## Infrastructure readiness

`GET /launcher/GetBaseInfo` accepts no required body or account credentials. It
validates the configured maintenance-response construction and returns HTTP 200
with `{"status":"ok"}`, or HTTP 503 with `{"status":"unavailable"}` if the
configuration is unusable. It does not return the native discovery envelope or
echo request data. Use this GET contract for Front Door probes; native clients
continue using POST. The project still registers exactly one function route.
