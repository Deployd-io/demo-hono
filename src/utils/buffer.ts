/**
 * @module
 * Buffer utility.
 */

import { sha256 } from './crypto'
const logger = console;

export const equal = (a: ArrayBuffer, b: ArrayBuffer): boolean => {
  logger.debug(`>>> Entering equal(a=<${typeof a}>,b=<${typeof b}>)`, { "event.action": "equal" });
  if (a === b) {
    return true
  }
  if (a.byteLength !== b.byteLength) {
    return false
  }

  const va = new DataView(a)
  const vb = new DataView(b)

  logger.debug(`equal(a=<${typeof a}>,b=<${typeof b}>): va → <${typeof va}>`, { "event.action": "equal" });
  let i = va.byteLength
  while (i--) {
    if (va.getUint8(i) !== vb.getUint8(i)) {
      return false
    }
  }

  logger.debug(`<<< Exiting equal(a=<${typeof a}>,b=<${typeof b}>)`, { "event.action": "equal" });
  return true
}

const constantTimeEqualString = (a: string, b: string): boolean => {
  logger.debug(`>>> Entering constantTimeEqualString(a=<${typeof a}>,b=<${typeof b}>)`, { "event.action": "constantTimeEqualString" });
  const aLen = a.length
  const bLen = b.length
  const maxLen = Math.max(aLen, bLen)
  let out = aLen ^ bLen
  logger.debug(`constantTimeEqualString(a=<${typeof a}>,b=<${typeof b}>): maxLen → ${maxLen}`, { "event.action": "constantTimeEqualString" });
  for (let i = 0; i < maxLen; i++) {
    const aChar = i < aLen ? a.charCodeAt(i) : 0
    logger.debug(`constantTimeEqualString(a=<${typeof a}>,b=<${typeof b}>): aChar → <${typeof aChar}>`, { "event.action": "constantTimeEqualString" });
    const bChar = i < bLen ? b.charCodeAt(i) : 0
    logger.debug(`constantTimeEqualString(a=<${typeof a}>,b=<${typeof b}>): bChar → <${typeof bChar}>`, { "event.action": "constantTimeEqualString" });
    out |= aChar ^ bChar
  }
  logger.debug(`<<< Exiting constantTimeEqualString(a=<${typeof a}>,b=<${typeof b}>)`, { "event.action": "constantTimeEqualString" });
  return out === 0
}

type StringHashFunction = (input: string) => string | null | Promise<string | null>

const timingSafeEqualString = async (
  a: string,
  b: string,
  hashFunction?: StringHashFunction
): Promise<boolean> => {
  logger.debug(`>>> Entering timingSafeEqualString(a=<${typeof a}>,b=<${typeof b}>,hashFunction=<redacted>)`, { "event.action": "timingSafeEqualString" });
  if (!hashFunction) {
    hashFunction = sha256
  }

  const [sa, sb] = await Promise.all([hashFunction(a), hashFunction(b)])

  if (sa == null || sb == null || typeof sa !== 'string' || typeof sb !== 'string') {
    return false
  }

  const hashEqual = constantTimeEqualString(sa, sb)
  const originalEqual = constantTimeEqualString(a, b)

  logger.debug(`timingSafeEqualString(a=<${typeof a}>,b=<${typeof b}>,hashFunction=<redacted>): hashEqual → <redacted>`, { "event.action": "timingSafeEqualString" });
  logger.debug(`<<< Exiting timingSafeEqualString(a=<${typeof a}>,b=<${typeof b}>,hashFunction=<redacted>)`, { "event.action": "timingSafeEqualString" });
  return hashEqual && originalEqual
}

type TimingSafeEqual = {
  (a: string, b: string, hashFunction?: StringHashFunction): Promise<boolean>
  /**
   * @deprecated object and boolean signatures that take boolean as first and second arguments, and functions with signatures that take non-string arguments have been deprecated
   */
  (
    a: string | object | boolean,
    b: string | object | boolean,
    hashFunction?: Function
  ): Promise<boolean>
}
export const timingSafeEqual: TimingSafeEqual = async (
  a,
  b,
  hashFunction?: Function
): Promise<boolean> => {
  logger.debug(`>>> Entering timingSafeEqual(a=<${typeof a}>,b=<${typeof b}>,hashFunction=<redacted>)`, { "event.action": "timingSafeEqual" });
  if (typeof a === 'string' && typeof b === 'string') {
    return timingSafeEqualString(a, b, hashFunction as StringHashFunction)
  }

  if (!hashFunction) {
    hashFunction = sha256
  }

  const [sa, sb] = await Promise.all([hashFunction(a), hashFunction(b)])

  if (!sa || !sb || typeof sa !== 'string' || typeof sb !== 'string') {
    return false
  }

  logger.debug(`<<< Exiting timingSafeEqual(a=<${typeof a}>,b=<${typeof b}>,hashFunction=<redacted>)`, { "event.action": "timingSafeEqual" });
  return timingSafeEqualString(sa, sb)
}

export const bufferToString = (buffer: ArrayBuffer): string => {
  logger.debug(`>>> Entering bufferToString(buffer=<${typeof buffer}>)`, { "event.action": "bufferToString" });
  if (buffer instanceof ArrayBuffer) {
    const enc = new TextDecoder('utf-8')
    return enc.decode(buffer)
  }
  logger.debug(`<<< Exiting bufferToString(buffer=<${typeof buffer}>)`, { "event.action": "bufferToString" });
  return buffer
}

export const bufferToFormData = (
  arrayBuffer: ArrayBuffer,
  contentType: string
): Promise<FormData> => {
  logger.debug(`>>> Entering bufferToFormData(arrayBuffer=<${typeof arrayBuffer}>,contentType=${contentType})`, { "event.action": "bufferToFormData", "logrite.contentType": contentType });
  const response = new Response(arrayBuffer, {
    headers: {
      // Normalize the media type (case-insensitive) while keeping parameters like the boundary
      'Content-Type': contentType.replace(/^[^;]+/, (mediaType) => mediaType.toLowerCase()),
    },
  })
  logger.debug(`bufferToFormData(arrayBuffer=<${typeof arrayBuffer}>,contentType=${contentType}): response → <${typeof response}>`, { "event.action": "bufferToFormData", "logrite.contentType": contentType });
  logger.debug(`<<< Exiting bufferToFormData(arrayBuffer=<${typeof arrayBuffer}>,contentType=${contentType})`, { "event.action": "bufferToFormData", "logrite.contentType": contentType });
  return response.formData()
}
