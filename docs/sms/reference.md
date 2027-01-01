# API reference

All exports of `automas/sms`. Full details are in the JSDoc shown by your editor.

## Client

### `createSmsClient(options?)`

Returns `{ send, sendMany, getBalance }`. Options: see [Configuration](/guide/configuration).

### `send(input)`

| Field         | Type                 | Notes                        |
| ------------- | -------------------- | ---------------------------- |
| `to`          | `string \| string[]` | required                     |
| `message`     | `string`             | required                     |
| `senderId`    | `string`             | overrides the configured one |
| `unicode`     | `boolean`            | overrides detection          |
| `scheduledAt` | `string`             | passed through               |
| `signal`      | `AbortSignal`        | cancellation                 |

Returns `{ ok, accepted, failed, messages, raw, error?, info }`.

### `sendMany(messages, options?)`

Each message is `{ to, message, id? }`. Options: `senderId`, `signal`.

### `getBalance(options?)`

Returns `{ balance, raw }`. Options: `signal`.

## Standalone functions

| Function                                       | Equivalent to |
| ---------------------------------------------- | ------------- |
| `sendSms(options, input)`                      | `send`        |
| `sendManySms(options, messages, callOptions?)` | `sendMany`    |
| `getSmsBalance(options?, callOptions?)`        | `getBalance`  |

## Helpers

| Export                           | Purpose                      |
| -------------------------------- | ---------------------------- |
| `normalizeMsisdn(number)`        | `8801…` form, or `undefined` |
| `analyzeMessage(text, unicode?)` | Encoding, length, segments   |
| `describeSmsStatus(code)`        | Meaning of a status code     |
| `SMS_STATUS`                     | All documented codes         |

## Message result

`{ to, ok, status, statusCode?, id?, clientId? }`

`ok` means Automas **accepted** the message. It is not a delivery receipt.
