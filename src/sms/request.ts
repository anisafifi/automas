import type { HttpRequest } from '../core/http.js'
import type { SmsConfig } from './config.js'
import type { MessageInfo } from './message.js'

/** One text going to one or more numbers. */
export interface Delivery {
  senderId: string
  message: string
  numbers: readonly string[]
  info: MessageInfo
  scheduledAt?: string | undefined
}

/** Chooses the endpoint according to `transport` and builds the request. */
export function buildSendRequest(config: SmsConfig, delivery: Delivery): HttpRequest {
  const { senderId, message, numbers, info, scheduledAt } = delivery
  const unicode = info.encoding === 'unicode'

  const useJson =
    scheduledAt !== undefined ||
    config.transport === 'json' ||
    (config.transport === 'auto' && !unicode && !info.long)

  return useJson
    ? {
        path: '/smsapiv4',
        json: {
          api_key: config.apiKey,
          senderid: senderId,
          type: info.long ? 'long' : 'text',
          scheduledDateTime: scheduledAt ?? '',
          msg: message,
          contacts: numbers.join('+'),
          ...(unicode && { smsformat: '8' }),
        },
      }
    : {
        path: '/smsapiv3',
        query: {
          apikey: config.apiKey,
          sender: senderId,
          msisdn: numbers.join(','),
          smstext: message,
          ...(info.long && { type: 'long' }),
          ...(unicode && { smsformat: '8' }),
        },
      }
}
