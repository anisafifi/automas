# Error handling

Every error extends `AutomasError` and has a `code` and a `deliveryUnknown` flag.

| Class                    | `code`       | When                          | May have sent?       |
| ------------------------ | ------------ | ----------------------------- | -------------------- |
| `AutomasConfigError`     | `CONFIG`     | Missing or invalid setting    | No                   |
| `AutomasValidationError` | `VALIDATION` | Bad number or empty text      | No                   |
| `AutomasSmsError`        | `API`        | Automas accepted nothing      | No                   |
| `AutomasApiError`        | `API`        | Balance check rejected        | No                   |
| `AutomasNetworkError`    | `NETWORK`    | Connection failed             | **Possibly**         |
| `AutomasTimeoutError`    | `TIMEOUT`    | No reply in `timeoutMs`       | **Possibly**         |
| `AutomasHttpError`       | `HTTP`       | Non-2xx without a status code | **Possibly**, if 5xx |
| `AutomasResponseError`   | `RESPONSE`   | Unreadable reply              | **Possibly**         |

If you cancel with your own `AbortSignal`, its reason is thrown unchanged.

```ts
import { AutomasError, AutomasSmsError } from 'automas/sms'

try {
  const result = await sms.send({ to: numbers, message })
  if (!result.ok) {
    const failed = result.messages.filter((m) => !m.ok)
    console.warn(failed)
  }
} catch (error) {
  if (error instanceof AutomasSmsError) {
    console.error(error.statusCode, error.result.messages)
  } else if (error instanceof AutomasError && error.deliveryUnknown) {
    // Do not resend automatically: check the Automas panel first.
  } else {
    throw error
  }
}
```

## Partial failure

`send` and `sendMany` return normally when at least one message was accepted. Always check
`result.ok`. If a later batch fails in transit, `result.error` holds the cause; that batch is
marked `Delivery unknown` and the rest `Not sent`.

## Retries

Sends are **never** retried, because the API has no idempotency key and a retry could deliver twice.
Balance checks are read-only and are retried up to twice.
