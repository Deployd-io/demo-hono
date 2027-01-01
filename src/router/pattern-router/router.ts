import type { Params, Result, Router } from '../../router'
import { METHOD_NAME_ALL, UnsupportedPathError } from '../../router'
const logger = console;

type Route<T> = [RegExp, string, T] // [pattern, method, handler]

const emptyParams = Object.create(null)

export class PatternRouter<T> implements Router<T> {
  name: string = 'PatternRouter'
  #routes: Route<T>[] = []

  add(method: string, path: string, handler: T) {
    logger.debug(`>>> Entering add(method=${method},path=<${typeof path}>,handler=<${typeof handler}>)`, { "event.action": "add", "logrite.method": method });
    const suffix = path.endsWith('/*') ? '(?:$|/)' : path.endsWith('*') ? '' : '/?$'
    path = path.replace(/\*$/, '')
    if (path.at(-1) === '?') {
      logger.debug(`add(method=${method},path=<${typeof path}>,handler=<${typeof handler}>): suffix → <${typeof suffix}>`, { "event.action": "add", "logrite.method": method });
      path = path.slice(0, -1)
      this.add(method, path.replace(/\/[^/]+$/, ''), handler)
    }

    const parts = (path.match(/\/?(:\w+(?:{(?:(?:{[\d,]+})|[^}])+})?)|\/?[^\/\?]+/g) || []).map(
      (part) => {
        const match = part.match(/^\/:([^{]+)(?:{(.*)})?/)
        return match
          ? `/(?<${match[1]}>${match[2] || '[^/]+'})`
          : part === '/*'
            ? '/[^/]+'
            : part.replace(/[.\\+*[^\]$()]/g, '\\$&')
      }
    )

    try {
      this.#routes.push([new RegExp(`^${parts.join('')}${suffix}`), method, handler])
    } catch {
      logger.error(`Exception in add(method=${method},path=<${typeof path}>,handler=<${typeof handler}>): (no error binding)`, { "event.action": "add", "event.category": "process", "logrite.method": method });
      logger.debug(`<<< Exiting add(method=${method},path=<${typeof path}>,handler=<${typeof handler}>)`, { "event.action": "add", "logrite.method": method });
      throw new UnsupportedPathError()
    }
  }

  match(method: string, path: string): Result<T> {
    const handlers: [T, Params][] = []

    for (let i = 0, len = this.#routes.length; i < len; i++) {
      const [pattern, routeMethod, handler] = this.#routes[i]

      if (routeMethod === method || routeMethod === METHOD_NAME_ALL) {
        const match = pattern.exec(path)
        if (match) {
          handlers.push([handler, match.groups || emptyParams])
          logger.debug(`>>> Entering match(method=${method},path=<${typeof path}>)`, { "event.action": "match", "logrite.method": method });
          logger.debug(`<<< Exiting match(method=${method},path=<${typeof path}>)`, { "event.action": "match", "logrite.method": method });
        }
      }
    }

    return [handlers]
  }
}
