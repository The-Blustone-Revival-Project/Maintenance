# Function API

The Azure Function project uses an empty route prefix, so every path below is
rooted at the deployed Function App hostname. All routes are anonymous because
they exist for compatibility with a legacy client. Place an appropriate gateway,
rate limit, and monitoring layer in front of them before using them publicly.

Launcher and key-exchange responses include `Cache-Control: no-store`.

When an application-level rate limit is exceeded, an endpoint returns
`429 Too Many Requests` with a `Retry-After` header and a JSON error response.
All Function routes share the same per-client allowance, which defaults to 30
requests per 60 seconds. These counters are local to an individual Function host
instance; the deployment edge should enforce the authoritative distributed rate
limit.

## `GET|POST /launcher/GetBaseInfo`

Returns launcher configuration containing the localized maintenance-page URL.

### Request

The optional `locale` value may be supplied as a query parameter or an
`application/x-www-form-urlencoded` body field. A query value takes precedence.
Missing and unsupported locales fall back to English.

Supported language families are English, Japanese, Korean, Simplified Chinese,
and Traditional Chinese. Examples include `en_US`, `ja_JP`, `ko_KR`, `zh_CN`,
and `zh_TW`. Other launcher fields are ignored.

```http
GET /launcher/GetBaseInfo?locale=ja_JP HTTP/1.1
Host: api.example.com
```

### `200 OK`

The exact `address` and `pv_url` values depend on deployment configuration.

```json
{
  "result_code": 1,
  "ret_data": {
    "result_code": 1002,
    "pv_url": "https://api.example.com/pv2",
    "res_ver": 0,
    "url_list": [
      {
        "url_key": "maintenance",
        "address": "https://maintenance.example.com/ja/index.html",
        "param_format": ""
      }
    ],
    "auto_login": true,
    "client_option": [],
    "hash_tag": []
  }
}
```

### `500 Internal Server Error`

Returned when `MAINTENANCE_SITE_BASE_URL` or `PV_SERVICE_URL` is missing or
invalid.

```json
{
  "error": "The launcher response is not configured correctly."
}
```

## `POST /shared_secret/Exchange`

Accepts a client public key and performs the legacy shared-secret exchange.

### Request

- Content type: `application/x-www-form-urlencoded`
- Field: `publicKey` (required and the only form field)
- Value: canonical Base64URL encoding of the expected 120-byte P-384 public-key
  blob (23-byte DER prefix followed by an uncompressed 97-byte point)

```http
POST /shared_secret/Exchange HTTP/1.1
Host: api.example.com
Content-Type: application/x-www-form-urlencoded

publicKey=<base64url-p384-public-key>
```

### `200 OK`

The function performs P-384 ECDH with the configured persistent server private
key, hashes the shared secret with SHA-384, and returns the server public key as
120 raw bytes. The response is `application/octet-stream`; it is not JSON,
Base64, URL-encoded, or newline-terminated.

Response headers:

- `PV-AccessToken`: an opaque, replaceable token
- `pv-signature`: ordinary Base64 encoding of
  `HMAC-SHA384(SHA384(ECDH secret), raw response body)`

Missing, malformed, wrong-curve, wrong-format, or invalid-point input returns
`400 Bad Request`. The submitted key is never echoed.

## `POST /pv_tracker/RecordInstall`

Compatibility placeholder. It ignores the request and returns an empty
`200 OK` response.

## `POST /pv_tracker/record_check_point`

Compatibility placeholder. It ignores the request and returns an empty
`200 OK` response.
