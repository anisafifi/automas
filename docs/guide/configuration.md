# Configuration

Every option is optional when the environment variables are set.

| Option      | Environment variable | Default                       |
| ----------- | -------------------- | ----------------------------- |
| `apiKey`    | `AUTOMAS_API_KEY`    | required                      |
| `senderId`  | `AUTOMAS_SENDER_ID`  | required for sending          |
| `baseUrl`   | `AUTOMAS_BASE_URL`   | `https://api.automas.com.bd`  |
| `env`       |                      | `process.env` where it exists |
| `timeoutMs` |                      | `15000`                       |
| `batchSize` |                      | `100`                         |
| `transport` |                      | `auto`                        |
| `fetch`     |                      | global `fetch`                |
| `logger`    |                      | silent                        |

Explicit options win over environment variables.

## Transport

Automas has two send endpoints. `auto` picks per message:

| Message         | Endpoint                | Why                                                                |
| --------------- | ----------------------- | ------------------------------------------------------------------ |
| Short ASCII     | `POST /smsapiv4` (JSON) | Keeps the API key out of the URL                                   |
| Unicode or long | `GET /smsapiv3` (query) | The only endpoint that fully documents `smsformat` and `type=long` |
| Scheduled       | `POST /smsapiv4` (JSON) | The only endpoint with `scheduledDateTime`                         |

Set `transport: 'json'` or `'query'` to force one. Scheduled messages always use JSON.

::: danger The API key can appear in logs
`/smsapiv3` and the balance endpoint require the key in the URL. Make sure your own proxies and
request logging do not record full URLs. The library redacts the key from its errors and never
logs URLs.
:::

## Logging

Pass anything with `debug` and `warn` methods. `console` works.

```ts
const sms = createSmsClient({ logger: console })
```

## Testing your code

Pass a fake `fetch`, so tests send nothing and cost nothing.

```ts
const sms = createSmsClient({
  apiKey: 'test',
  senderId: 'TEST',
  fetch: async () => Response.json({ response: [{ status: 0, id: 1, msisdn: '8801712345678' }] }),
})
```
