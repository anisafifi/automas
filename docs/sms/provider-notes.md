# Provider API notes

The Automas documentation leaves some behavior unspecified. This library's choices are listed so
you know what has **not been confirmed against the live API**.

## Confirmed on the live API

`/smsapiv4` returns a bare array, `[{"status":0,"id":…,"msisdn":"8801…"}]`, not the documented
`{"response":[…]}`. Both are accepted.

`/smsapimany` (dynamic SMS) answered with HTTP 500 and a server-side JSON serialization error, so
`sendMany` does not use it.

## Unconfirmed

| Topic                                                                   | Assumption                                               |
| ----------------------------------------------------------------------- | -------------------------------------------------------- |
| Unicode or long text on `/smsapiv4` (scheduled, or `transport: 'json'`) | Same `smsformat=8` and `type=long` values as `/smsapiv3` |
| `scheduledDateTime` format                                              | Passed through                                           |
| Error response bodies                                                   | Several shapes are accepted                              |
| Recipients per request                                                  | Limit unknown; defaults to 100                           |
| Returned `msisdn`                                                       | Matched after normalization                              |

If you find different behavior, please
[open an issue](https://github.com/anisafifi/automas/issues) with the response body, after
removing your API key and phone numbers.
