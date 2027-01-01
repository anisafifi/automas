# Runtimes

The library uses only `fetch`, `URL`, `AbortSignal` and other standard Web APIs.

## Node.js and Bun

Node.js 22.12 or later, or Bun. `createSmsClient()` reads `process.env`.

## Cloudflare Workers

Bindings arrive in the handler, so pass them in.

```ts
import { createSmsClient } from 'automas/sms'

interface Env {
  AUTOMAS_API_KEY: string
  AUTOMAS_SENDER_ID: string
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const sms = createSmsClient({ env })
    const { balance } = await sms.getBalance()
    return Response.json({ balance })
  },
}
```

```sh
wrangler secret put AUTOMAS_API_KEY
wrangler secret put AUTOMAS_SENDER_ID
```

::: tip IP allow-lists
Status `108` (IP Address Not Allowed) means your Automas account restricts source IPs.
Workers and most serverless platforms have no fixed outbound IP, so the restriction must be lifted
or requests routed through a server with a static IP.
:::
