import type { Result, Router } from '../../router'
import { MESSAGE_MATCHER_IS_ALREADY_BUILT, UnsupportedPathError } from '../../router'
const logger = console;

export class SmartRouter<T> implements Router<T> {
  name: string = 'SmartRouter'
  #routers: Router<T>[] = []
  #routes?: [string, string, T][] = []

  constructor(init: { routers: Router<T>[] }) {
    logger.debug(`>>> Entering constructor(init=<${typeof init}>)`, { "event.action": "constructor" });
    this.#routers = init.routers
    logger.debug(`<<< Exiting constructor(init=<${typeof init}>)`, { "event.action": "constructor" });
  }

  add(method: string, path: string, handler: T) {
    logger.debug(`>>> Entering add(method=${method},path=<${typeof path}>,handler=<${typeof handler}>)`, { "event.action": "add", "logrite.method": method });
    if (!this.#routes) {
      throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT)
    }

    this.#routes.push([method, path, handler])
    logger.debug(`<<< Exiting add(method=${method},path=<${typeof path}>,handler=<${typeof handler}>)`, { "event.action": "add", "logrite.method": method });
  }

  match(method: string, path: string): Result<T> {
    if (!this.#routes) {
      throw new Error('Fatal error')
    }
    logger.debug(`>>> Entering match(method=${method},path=<${typeof path}>)`, { "event.action": "match", "logrite.method": method });

    const routers = this.#routers
    const routes = this.#routes

    const len = routers.length
    let i = 0
    let res
    for (; i < len; i++) {
      const router = routers[i]
      try {
        for (let i = 0, len = routes.length; i < len; i++) {
          router.add(...routes[i])
        }
        res = router.match(method, path)
      } catch (e) {
        logger.error(`Exception in match(method=$<{method}>,path=<${typeof path}>): <${e instanceof Error ? e.name : typeof e}>`, e instanceof Error ? e.name : typeof e, { "event.action": "match", "event.category": "process", "logrite.method": method });
        if (e instanceof UnsupportedPathError) {
          continue
        }
        throw e
      }

      this.match = router.match.bind(router)
      this.#routers = [router]
      this.#routes = undefined
      break
    }

    if (i === len) {
      // not found
      throw new Error('Fatal error')
    }

    // e.g. "SmartRouter + RegExpRouter"
    this.name = `SmartRouter + ${this.activeRouter.name}`
    logger.debug(`match(method=${method},path=<${typeof path}>): this.name → <${typeof this.name}>`, { "event.action": "match", "logrite.method": method });

    logger.debug(`<<< Exiting match(method=${method},path=<${typeof path}>)`, { "event.action": "match", "logrite.method": method });
    return res as Result<T>
  }

  get activeRouter(): Router<T> {
    if (this.#routes || this.#routers.length !== 1) {
      throw new Error('No active router has been determined yet.')
    }

    return this.#routers[0]
  }
}
