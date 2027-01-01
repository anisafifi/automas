# Sending

## One message

```ts
await sms.send({ to: '01712345678', message: 'Hello' })
```

## The same message to many

```ts
await sms.send({ to: ['01712345678', '01812345678'], message: 'Office closed tomorrow' })
```

Lists longer than `batchSize` are split into sequential requests. Duplicate numbers are sent once.

## A different message to each

```ts
const result = await sms.sendMany([
  { to: '01712345678', message: 'Rahim, your bill is ready', id: 101 },
  { to: '01812345678', message: 'Karim, your bill is ready', id: 102 },
])
result.messages.map((m) => [m.clientId, m.ok, m.id])
```

::: warning
Automas documents no Unicode or long-message flag for this endpoint. Test Bangla and long texts
with your account before relying on them, or call `send` for each.
:::

## Numbers

`01712345678`, `8801712345678`, `+880 1712-345678` and `008801712345678` are all accepted and
converted to `8801712345678`. If any number is invalid, **nothing is sent** and the error lists
them. Filter first if you prefer to skip bad ones:

```ts
import { normalizeMsisdn } from 'automas/sms'

const valid = numbers.filter((n) => normalizeMsisdn(n))
```

## Bangla, emoji and long messages

Detected automatically.

| Encoding | Single SMS | Per part when long |
| -------- | ---------- | ------------------ |
| ASCII    | 160        | 153                |
| Unicode  | 70         | 67                 |

```ts
import { analyzeMessage } from 'automas/sms'

analyzeMessage('আপনার কোড ১২৩৪') // { encoding: 'unicode', length: 14, segments: 1, long: false }
```

Segment counts are estimates; your Automas bill is authoritative. A single curly quote or `৳`
makes the whole message Unicode.

## Scheduling

```ts
await sms.send({ to: '01712345678', message: 'Reminder', scheduledAt: '…' })
```

The value is passed through unchanged. Automas does not document its format or timezone, so ask
them first.

## Without a client

For the smallest bundle, import a single function.

```ts
import { sendSms } from 'automas/sms'

await sendSms({ env }, { to: '01712345678', message: 'Hello' })
```
