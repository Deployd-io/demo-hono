/**
 * @module
 * Logger Middleware for Hono.
 */

import type { MiddlewareHandler } from '../../types'
import { getColorEnabledAsync } from '../../utils/color'

enum LogPrefix {
  Outgoing = '-->',
  Incoming = '<--',
  Error = 'xxx',
}

const humanize = (times: string[]) => {
  console.debug(`>>> Entering humanize(times=<${typeof times}>)`, { "event.action": "humanize" });
  const [delimiter, separator] = [',', '.']

  const orderTimes = times.map((v) => v.replace(/(\d)(?=(\d\d\d)+(?!\d))/g, '$1' + delimiter))

  console.debug(`humanize(times=<${typeof times}>): orderTimes → <${typeof orderTimes}>`, { "event.action": "humanize" });
  console.debug(`<<< Exiting humanize(times=<${typeof times}>)`, { "event.action": "humanize" });
  return orderTimes.join(separator)
}

const time = (start: number) => {
  console.debug(`>>> Entering time(start=${start})`, { "event.action": "time", "logrite.start": start });
  const delta = Date.now() - start
  return humanize([delta < 1000 ? delta + 'ms' : Math.round(delta / 1000) + 's'])
  console.debug(`time(start=${start}): delta → <${typeof delta}>`, { "event.action": "time", "logrite.start": start });
  console.debug(`<<< Exiting time(start=${start})`, { "event.action": "time", "logrite.start": start });
}

const colorStatus = async (status: number) => {
  console.debug(`>>> Entering colorStatus(status=${status})`, { "event.action": "colorStatus", "logrite.status": status });
  const colorEnabled = await getColorEnabledAsync()
  if (colorEnabled) {
    console.debug(`colorStatus(status=${status}): colorEnabled → ${colorEnabled}`, { "event.action": "colorStatus", "logrite.status": status });
    switch ((status / 100) | 0) {
      case 5: // red = error
        return `\x1b[31m${status}\x1b[0m`
      case 4: // yellow = warning
        return `\x1b[33m${status}\x1b[0m`
      case 3: // cyan = redirect
        return `\x1b[36m${status}\x1b[0m`
      case 2: // green = success
        return `\x1b[32m${status}\x1b[0m`
    }
  }
  // Fallback to unsupported status code.
  // E.g.) Bun and Deno supports new Response with 101, but Node.js does not.
  // And those may evolve to accept more status.
  console.debug(`<<< Exiting colorStatus(status=${status})`, { "event.action": "colorStatus", "logrite.status": status });
  return `${status}`
}

type PrintFunc = (str: string, ...rest: string[]) => void

async function log(
  fn: PrintFunc,
  prefix: string,
  method: string,
  path: string,
  status: number = 0,
  elapsed?: string
) {
  console.debug(`>>> Entering log(fn=<${typeof fn}>,prefix=<${typeof prefix}>,method=${method},path=<${typeof path}>,status=${status},elapsed=${elapsed})`, { "event.action": "log", "logrite.method": method, "logrite.status": status, "logrite.elapsed": elapsed });
  const out =
    prefix === LogPrefix.Incoming
      ? `${prefix} ${method} ${path}`
      : `${prefix} ${method} ${path} ${await colorStatus(status)} ${elapsed}`
  fn(out)
  console.debug(`<<< Exiting log(fn=<${typeof fn}>,prefix=<${typeof prefix}>,method=${method},path=<${typeof path}>,status=${status},elapsed=${elapsed})`, { "event.action": "log", "logrite.method": method, "logrite.status": status, "logrite.elapsed": elapsed });
}

/**
 * Logger Middleware for Hono.
 *
 * @see {@link https://hono.dev/docs/middleware/builtin/logger}
 *
 * @param {PrintFunc} [fn=console.log] - Optional function for customized logging behavior.
 * @returns {MiddlewareHandler} The middleware handler function.
 *
 * @example
 * ```ts
 * const app = new Hono()
 *
 * app.use(logger())
 * app.get('/', (c) => c.text('Hello Hono!'))
 * ```
 */
export const logger = (fn: PrintFunc = console.log): MiddlewareHandler => {
  console.debug(`>>> Entering logger(fn=<${typeof fn}>)`, { "event.action": "logger" });
  return async function logger(c, next) {
    const { method, url } = c.req

    const path = url.slice(url.indexOf('/', 8))

    await log(fn, LogPrefix.Incoming, method, path)

    const start = Date.now()

    await next()

    await log(fn, LogPrefix.Outgoing, method, path, c.res.status, time(start))
  }
  console.debug(`<<< Exiting logger(fn=<${typeof fn}>)`, { "event.action": "logger" });
}
