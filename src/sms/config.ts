import { type CoreConfig, readEnv, resolveCoreConfig } from '../core/config.js'
import { AutomasConfigError } from '../core/errors.js'
import type { SmsOptions } from './types.js'

/** Resolved SMS settings. */
export interface SmsConfig extends CoreConfig {
  senderId: string | undefined
  transport: 'auto' | 'json' | 'query'
  batchSize: number
}

/** Applies the SMS defaults. The sender ID is checked later, since balance checks need none. */
export function resolveSmsConfig(options: SmsOptions): SmsConfig {
  const batchSize = options.batchSize ?? 100
  if (!Number.isInteger(batchSize) || batchSize < 1) {
    throw new AutomasConfigError('`batchSize` must be a positive integer')
  }
  return {
    ...resolveCoreConfig(options),
    senderId: options.senderId?.trim() || readEnv(options.env, 'AUTOMAS_SENDER_ID'),
    transport: options.transport ?? 'auto',
    batchSize,
  }
}

/** Returns the sender ID for a call, or throws when none is configured. */
export function requireSenderId(config: SmsConfig, override: string | undefined): string {
  const senderId = override?.trim() || config.senderId
  if (!senderId) {
    throw new AutomasConfigError('Missing sender ID: pass `senderId` or set AUTOMAS_SENDER_ID')
  }
  return senderId
}
