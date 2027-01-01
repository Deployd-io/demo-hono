/**
 * @module
 * Crypto utility.
 */

import type { JSONValue } from './types'
const logger = console;

type Algorithm = {
  name: string
  alias: string
}

type Data = string | boolean | number | JSONValue | ArrayBufferView | ArrayBuffer

export const sha256 = async (data: Data): Promise<string | null> => {
  logger.debug(`>>> Entering sha256(data=<${typeof data}>)`, { "event.action": "sha256" });
  const algorithm: Algorithm = { name: 'SHA-256', alias: 'sha256' }
  const hash = await createHash(data, algorithm)
  logger.debug(`sha256(data=<${typeof data}>): hash → <redacted>`, { "event.action": "sha256" });
  logger.debug(`<<< Exiting sha256(data=<${typeof data}>)`, { "event.action": "sha256" });
  return hash
}

export const sha1 = async (data: Data): Promise<string | null> => {
  logger.debug(`>>> Entering sha1(data=<${typeof data}>)`, { "event.action": "sha1" });
  const algorithm: Algorithm = { name: 'SHA-1', alias: 'sha1' }
  const hash = await createHash(data, algorithm)
  logger.debug(`sha1(data=<${typeof data}>): hash → <redacted>`, { "event.action": "sha1" });
  logger.debug(`<<< Exiting sha1(data=<${typeof data}>)`, { "event.action": "sha1" });
  logger.debug(`>>> Entering createHash(data=<${typeof data}>,algorithm=<${typeof algorithm}>)`, { "event.action": "createHash" });
  logger.debug(`<<< Exiting createHash(data=<${typeof data}>,algorithm=<${typeof algorithm}>)`, { "event.action": "createHash" });
  return hash
}

export const md5 = async (data: Data): Promise<string | null> => {
  logger.debug(`>>> Entering md5(data=<${typeof data}>)`, { "event.action": "md5" });
  const algorithm: Algorithm = { name: 'MD5', alias: 'md5' }
  const hash = await createHash(data, algorithm)
  logger.debug(`md5(data=<${typeof data}>): hash → <redacted>`, { "event.action": "md5" });
  logger.debug(`<<< Exiting md5(data=<${typeof data}>)`, { "event.action": "md5" });
  return hash
}

export const createHash = async (data: Data, algorithm: Algorithm): Promise<string | null> => {
  let sourceBuffer: ArrayBufferView | ArrayBuffer

  if (ArrayBuffer.isView(data) || data instanceof ArrayBuffer) {
    sourceBuffer = data
  } else {
    if (typeof data === 'object') {
      data = JSON.stringify(data)
    }
    sourceBuffer = new TextEncoder().encode(String(data))
  }

  if (crypto && crypto.subtle) {
    const buffer = await crypto.subtle.digest(
      {
        name: algorithm.name,
      },
      sourceBuffer as ArrayBuffer
    )
    const hash = Array.prototype.map
      .call(new Uint8Array(buffer), (x) => ('00' + x.toString(16)).slice(-2))
      .join('')
    return hash
  }
  return null
}
