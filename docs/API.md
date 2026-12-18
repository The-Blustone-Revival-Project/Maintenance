# Maintenance discovery API

`POST /launcher/GetBaseInfo`, anonymous, form URL-encoded. No encryption envelope
or authentication token is required for discovery. GET is not supported.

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

Responses carry `Cache-Control: no-store`. Unlike the retired shim, `1002` is
the **outer** result code; there is no nested `ret_data.result_code`, `pv_enc`
or `pv_encrypt`. The URL-list entries mirror PV's current maintenance response.
They do not enable login during maintenance or add additional routes here.

Malformed forms, wrong app codes and unsupported content types return HTTP 200
with `{"result_code":2,"ret_data":{}}`. Duplicate form keys and NUL values are
rejected. Bodies over 64 KiB return HTTP 413. Other methods return HTTP 405;
the Functions host can reject them before the handler. Invalid URL configuration
returns a generic HTTP 500 without exposing settings or request contents.
