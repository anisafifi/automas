# Balance

```ts
const { balance, raw } = await sms.getBalance()
```

No sender ID is needed. Network errors, timeouts and HTTP 5xx are retried up to twice.

The error format of this endpoint is undocumented. A balance has decimals (`xxxx.xx`), so a bare
whole number matching a documented status code, such as `106`, is treated as an error.
