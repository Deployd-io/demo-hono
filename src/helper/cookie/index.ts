/**
 * @module
 * Cookie Helper for Hono.
 */

import type { Context } from '../../context'
import { parse, parseSigned, serialize, serializeSigned } from '../../utils/cookie'
import type { Cookie, CookieOptions, CookiePrefixOptions, SignedCookie } from '../../utils/cookie'
const logger = console;

interface GetCookie {
  (c: Context, key: string): string | undefined
  (c: Context): Cookie
  (c: Context, key: string, prefixOptions?: CookiePrefixOptions): string | undefined
}

interface GetSignedCookie {
  (c: Context, secret: string | BufferSource, key: string): Promise<string | undefined | false>
  (c: Context, secret: string | BufferSource): Promise<SignedCookie>
  (
    c: Context,
    secret: string | BufferSource,
    key: string,
    prefixOptions?: CookiePrefixOptions
  ): Promise<string | undefined | false>
}

export const getCookie: GetCookie = (c, key?, prefix?: CookiePrefixOptions) => {
  logger.debug(`>>> Entering getCookie(c=<${typeof c}>,key=<${typeof key}>,prefix=<${typeof prefix}>)`, { "event.action": "getCookie" });
  const cookie = c.req.raw.headers.get('Cookie')
  if (typeof key === 'string') {
    logger.debug(`getCookie(c=<${typeof c}>,key=<${typeof key}>,prefix=<${typeof prefix}>): cookie → <redacted>`, { "event.action": "getCookie" });
    if (!cookie) {
      return undefined
    }
    let finalKey = key
    if (prefix === 'secure') {
      finalKey = '__Secure-' + key
    } else if (prefix === 'host') {
      finalKey = '__Host-' + key
    }
    const obj = parse(cookie, finalKey)
    return obj[finalKey]
  }
  if (!cookie) {
    return {}
  }
  const obj = parse(cookie)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  logger.debug(`getCookie(c=<${typeof c}>,key=<${typeof key}>,prefix=<${typeof prefix}>): obj → <${typeof obj}>`, { "event.action": "getCookie" });
  logger.debug(`<<< Exiting getCookie(c=<${typeof c}>,key=<${typeof key}>,prefix=<${typeof prefix}>)`, { "event.action": "getCookie" });
  return obj as any
}

export const getSignedCookie: GetSignedCookie = async (
  c,
  secret,
  key?,
  prefix?: CookiePrefixOptions
) => {
  logger.debug(`>>> Entering getSignedCookie(c=<${typeof c}>,secret=<redacted>,key=<${typeof key}>,prefix=<${typeof prefix}>)`, { "event.action": "getSignedCookie" });
  const cookie = c.req.raw.headers.get('Cookie')
  if (typeof key === 'string') {
    logger.debug(`getSignedCookie(c=<${typeof c}>,secret=<redacted>,key=<${typeof key}>,prefix=<${typeof prefix}>): cookie → <redacted>`, { "event.action": "getSignedCookie" });
    if (!cookie) {
      return undefined
    }
    let finalKey = key
    if (prefix === 'secure') {
      finalKey = '__Secure-' + key
    } else if (prefix === 'host') {
      finalKey = '__Host-' + key
    }
    const obj = await parseSigned(cookie, secret, finalKey)
    logger.debug(`<<< Exiting getSignedCookie(c=<${typeof c}>,secret=<redacted>,key=<${typeof key}>,prefix=<${typeof prefix}>)`, { "event.action": "getSignedCookie" });
    return obj[finalKey]
  }
  if (!cookie) {
    return {}
  }
  const obj = await parseSigned(cookie, secret)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  logger.debug(`getSignedCookie(c=<${typeof c}>,secret=<redacted>,key=<${typeof key}>,prefix=<${typeof prefix}>): obj → <${typeof obj}>`, { "event.action": "getSignedCookie" });
  return obj as any
}

export const generateCookie = (name: string, value: string, opt?: CookieOptions): string => {
  logger.debug(`>>> Entering generateCookie(name=<${typeof name}>,value=<redacted>,opt=<redacted>)`, { "event.action": "generateCookie" });
  // Cookie names prefixed with __Secure- can be used only if they are set with the secure attribute.
  // Cookie names prefixed with __Host- can be used only if they are set with the secure attribute, must have a path of / (meaning any path at the host)
  // and must not have a Domain attribute.
  // Read more at https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Set-Cookie#cookie_prefixes'
  let cookie
  if (opt?.prefix === 'secure') {
    cookie = serialize('__Secure-' + name, value, { path: '/', ...opt, secure: true })
  } else if (opt?.prefix === 'host') {
    cookie = serialize('__Host-' + name, value, {
      ...opt,
      path: '/',
      secure: true,
      domain: undefined,
    })
  } else {
    cookie = serialize(name, value, { path: '/', ...opt })
  }
  logger.debug(`<<< Exiting generateCookie(name=<${typeof name}>,value=<redacted>,opt=<redacted>)`, { "event.action": "generateCookie" });
  return cookie
}

export const setCookie = (c: Context, name: string, value: string, opt?: CookieOptions): void => {
  logger.debug(`>>> Entering setCookie(c=<${typeof c}>,name=<${typeof name}>,value=<redacted>,opt=<redacted>)`, { "event.action": "setCookie" });
  const cookie = generateCookie(name, value, opt)
  c.header('Set-Cookie', cookie, { append: true })
  logger.debug(`setCookie(c=<${typeof c}>,name=<${typeof name}>,value=<redacted>,opt=<redacted>): cookie → <redacted>`, { "event.action": "setCookie" });
  logger.debug(`<<< Exiting setCookie(c=<${typeof c}>,name=<${typeof name}>,value=<redacted>,opt=<redacted>)`, { "event.action": "setCookie" });
}

export const generateSignedCookie = async (
  name: string,
  value: string,
  secret: string | BufferSource,
  opt?: CookieOptions
): Promise<string> => {
  logger.debug(`>>> Entering generateSignedCookie(name=<${typeof name}>,value=<redacted>,secret=<redacted>,opt=<redacted>)`, { "event.action": "generateSignedCookie" });
  let cookie
  if (opt?.prefix === 'secure') {
    cookie = await serializeSigned('__Secure-' + name, value, secret, {
      path: '/',
      ...opt,
      secure: true,
    })
  } else if (opt?.prefix === 'host') {
    cookie = await serializeSigned('__Host-' + name, value, secret, {
      ...opt,
      path: '/',
      secure: true,
      domain: undefined,
    })
  } else {
    cookie = await serializeSigned(name, value, secret, { path: '/', ...opt })
  }
  logger.debug(`<<< Exiting generateSignedCookie(name=<${typeof name}>,value=<redacted>,secret=<redacted>,opt=<redacted>)`, { "event.action": "generateSignedCookie" });
  return cookie
}

export const setSignedCookie = async (
  c: Context,
  name: string,
  value: string,
  secret: string | BufferSource,
  opt?: CookieOptions
): Promise<void> => {
  logger.debug(`>>> Entering setSignedCookie(c=<${typeof c}>,name=<${typeof name}>,value=<redacted>,secret=<redacted>,opt=<redacted>)`, { "event.action": "setSignedCookie" });
  const cookie = await generateSignedCookie(name, value, secret, opt)
  c.header('set-cookie', cookie, { append: true })
  logger.debug(`setSignedCookie(c=<${typeof c}>,name=<${typeof name}>,value=<redacted>,secret=<redacted>,opt=<redacted>): cookie → <redacted>`, { "event.action": "setSignedCookie" });
  logger.debug(`<<< Exiting setSignedCookie(c=<${typeof c}>,name=<${typeof name}>,value=<redacted>,secret=<redacted>,opt=<redacted>)`, { "event.action": "setSignedCookie" });
}

export const deleteCookie = (c: Context, name: string, opt?: CookieOptions): string | undefined => {
  logger.debug(`>>> Entering deleteCookie(c=<${typeof c}>,name=<${typeof name}>,opt=<redacted>)`, { "event.action": "deleteCookie" });
  const deletedCookie = getCookie(c, name, opt?.prefix)
  setCookie(c, name, '', { ...opt, maxAge: 0 })
  logger.debug(`deleteCookie(c=<${typeof c}>,name=<${typeof name}>,opt=<redacted>): deletedCookie → <redacted>`, { "event.action": "deleteCookie" });
  logger.debug(`<<< Exiting deleteCookie(c=<${typeof c}>,name=<${typeof name}>,opt=<redacted>)`, { "event.action": "deleteCookie" });
  return deletedCookie
}
