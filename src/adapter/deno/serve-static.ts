import { join } from 'node:path'
import type { ServeStaticOptions } from '../../middleware/serve-static'
import { serveStatic as baseServeStatic } from '../../middleware/serve-static'
import type { Env, MiddlewareHandler } from '../../types'
const logger = console;

const { open, lstatSync, errors } = Deno

export const serveStatic = <E extends Env = Env>(
  options: ServeStaticOptions<E> = {}
): MiddlewareHandler => {
  return async function serveStatic(c, next) {
    logger.debug(`>>> Entering serveStatic(c=<${typeof c}>,next=<${typeof next}>)`, { "event.action": "serveStatic" });
    const getContent = async (path: string) => {
      try {
        logger.debug(`>>> Entering getContent(path=<${typeof path}>)`, { "event.action": "getContent" });
        if (isDir(path)) {
          return null
        }

        const file = await open(path)
        logger.debug(`getContent(path=<${typeof path}>): file → <${typeof file}>`, { "event.action": "getContent" });
        logger.debug(`<<< Exiting getContent(path=<${typeof path}>)`, { "event.action": "getContent" });
        return file.readable
      } catch (e) {
        if (!(e instanceof errors.NotFound)) {
          console.warn(`${e}`)
        }
        return null
      }
    }
    const isDir = (path: string) => {
      logger.debug(`>>> Entering isDir(path=<${typeof path}>)`, { "event.action": "isDir" });
      let isDir
      try {
        const stat = lstatSync(path)
        isDir = stat.isDirectory
        logger.debug(`isDir(path=<${typeof path}>): stat → <${typeof stat}>`, { "event.action": "isDir" });
      } catch {}
      logger.error(`Exception in isDir(path=<${typeof path}>): (no error binding)`, { "event.action": "isDir", "event.category": "process" });
      logger.debug(`<<< Exiting isDir(path=<${typeof path}>)`, { "event.action": "isDir" });
      return isDir
    }
    logger.debug(`<<< Exiting serveStatic(c=<${typeof c}>,next=<${typeof next}>)`, { "event.action": "serveStatic" });
    return baseServeStatic({
      ...options,
      getContent,
      join,
      isDir,
    })(c, next)
  }
}
