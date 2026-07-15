# AddrVal
Google Maps-based address validation server

## Usage
Just do a `GET /` to the server and receive address validation information. 
Auth is abstracted away by the server. This repo makes the Google Maps Addresses API
accessible for James River Church's needs:
- Capability for proper CORS settings for our environment
- Server-side caching to be good stewards of the service we use


## Environment variables
| Name              | Type       | Description                                                                                        | Required? | Default                 |
| ----------------- | ---------- | -------------------------------------------------------------------------------------------------- | --------- | ----------------------- |
| `GOOGLE_MAPS_KEY` | `string`   | Google Maps Platform key with Address Validation API permission                                    | Yes       |                         |
| `ALLOW_ORIGIN`    | `string`   | Access-Control-Allow-Origin header value                                                           | Yes       |                         |
| `PORT`            | `int`      | Server port                                                                                        | No        | `10000`                 |
| `CACHE_COUNT`     | `int`      | Number of successful Maps responses to cache                                                       | No        | 50,000                  |
| `ALLOWED_IPS`     | `string[]` | JSON-formatted array of IP addresses (IPv4 and IPv6). Requests from all other IPs will be dropped. | No        | `[]` (All IP addresses) |
| `ENABLE_LOGGING`  | `bool`     | Log traffic statistics.                                                                            | No        | false                   |
