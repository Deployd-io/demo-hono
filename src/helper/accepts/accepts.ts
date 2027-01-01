import type { Context } from '../../context'
import { parseAccept } from '../../utils/accept'
import type { AcceptHeader } from '../../utils/headers'
const logger = console;

export interface Accept {
  type: string
  params: Record<string, string>
  q: number
}

export interface acceptsConfig {
  header: AcceptHeader
  supports: string[]
  default: string
}

export interface acceptsOptions extends acceptsConfig {
  match?: (accepts: Accept[], config: acceptsConfig) => string
}

export const defaultMatch = (accepts: Accept[], config: acceptsConfig): string => {
  const { supports, default: defaultSupport } = config
  const accept = accepts.sort((a, b) => b.q - a.q).find((accept) => supports.includes(accept.type))
  return accept ? accept.type : defaultSupport
}

/**
 * Match the accept header with the given options.
 * @example
 * ```ts
 * app.get('/users', (c) => {
 *   const lang = accepts(c, {
 *     header: 'Accept-Language',
 *     supports: ['en', 'zh'],
 *     default: 'en',
 *   })
 * })
 * ```
 */
export const accepts = (c: Context, options: acceptsOptions): string => {
  logger.debug(`>>> Entering accepts(c=<${typeof c}>,options=<${typeof options}>)`, { "event.action": "accepts" });
  const acceptHeader = c.req.header(options.header)
  if (!acceptHeader) {
    logger.debug(`accepts(c=<${typeof c}>,options=<${typeof options}>): acceptHeader → <${typeof acceptHeader}>`, { "event.action": "accepts" });
    return options.default
  }
  const accepts = parseAccept(acceptHeader)
  const match = options.match || defaultMatch

  logger.debug(`<<< Exiting accepts(c=<${typeof c}>,options=<${typeof options}>)`, { "event.action": "accepts" });
  return match(accepts, options)
}
