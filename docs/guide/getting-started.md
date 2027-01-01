# Getting started

`automas` is an unofficial client for the [Automas](https://automas.com.bd) API.

## Install

::: code-group

```sh [npm]
npm install automas
```

```sh [bun]
bun add automas
```

```sh [pnpm]
pnpm add automas
```

:::

## Get credentials

From the Automas panel, copy your **API key** and an **approved sender ID**, then set:

```sh
AUTOMAS_API_KEY=your-api-key
AUTOMAS_SENDER_ID=your-sender-id
```

## Send your first SMS

```ts
import { createSmsClient } from 'automas/sms'

const sms = createSmsClient()

const result = await sms.send({ to: '01712345678', message: 'Your code is 1234' })
console.log(result.messages[0]?.id)
```

::: warning Server-side only
The API key can spend your balance. Never ship it to a browser or a mobile app.
:::

## Package layout

| Import        | Contents                               |
| ------------- | -------------------------------------- |
| `automas/sms` | SMS: sending, balance, helpers, errors |
| `automas`     | Shared errors and configuration types  |

Each Automas service gets its own entry point, so adding others later does not grow your SMS bundle.
The package is ESM only.
