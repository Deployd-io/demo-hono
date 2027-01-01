const logger = console;
/**
 * @module
 * Encode utility.
 */

export const decodeBase64Url = (str: string): Uint8Array<ArrayBuffer> => {
  logger.debug(`>>> Entering decodeBase64Url(str=<${typeof str}>)`, { "event.action": "decodeBase64Url" });
  logger.debug(`<<< Exiting decodeBase64Url(str=<${typeof str}>)`, { "event.action": "decodeBase64Url" });
  return decodeBase64(str.replace(/_|-/g, (m) => ({ _: '/', '-': '+' })[m] ?? m))
}

export const encodeBase64Url = (buf: ArrayBufferLike): string =>
  encodeBase64(buf).replace(/\/|\+/g, (m) => ({ '/': '_', '+': '-' })[m] ?? m)

// This approach is written in MDN.
// btoa does not support utf-8 characters. So we need a little bit hack.
export const encodeBase64 = (buf: ArrayBufferLike): string => {
  logger.debug(`>>> Entering encodeBase64(buf=<${typeof buf}>)`, { "event.action": "encodeBase64" });
  let binary = ''
  const bytes = new Uint8Array(buf)
  for (let i = 0, len = bytes.length; i < len; i++) {
    logger.debug(`encodeBase64(buf=<${typeof buf}>): binary → <${typeof binary}>`, { "event.action": "encodeBase64" });
    binary += String.fromCharCode(bytes[i])
  }
  logger.debug(`encodeBase64(buf=<${typeof buf}>): bytes → <${typeof bytes}>`, { "event.action": "encodeBase64" });
  logger.debug(`<<< Exiting encodeBase64(buf=<${typeof buf}>)`, { "event.action": "encodeBase64" });
  return btoa(binary)
}

// atob does not support utf-8 characters. So we need a little bit hack.
export const decodeBase64 = (str: string): Uint8Array<ArrayBuffer> => {
  logger.debug(`>>> Entering decodeBase64(str=<${typeof str}>)`, { "event.action": "decodeBase64" });
  const binary = atob(str)
  const bytes = new Uint8Array<ArrayBuffer>(new ArrayBuffer(binary.length))
  const half = binary.length / 2
  logger.debug(`decodeBase64(str=<${typeof str}>): binary → <${typeof binary}>`, { "event.action": "decodeBase64" });
  logger.debug(`decodeBase64(str=<${typeof str}>): bytes → <${typeof bytes}>`, { "event.action": "decodeBase64" });
  for (let i = 0, j = binary.length - 1; i <= half; i++, j--) {
    bytes[i] = binary.charCodeAt(i)
    bytes[j] = binary.charCodeAt(j)
  }
  return bytes
}
