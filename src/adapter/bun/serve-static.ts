/* eslint-disable @typescript-eslint/ban-ts-comment */
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { serveStatic as baseServeStatic } from '../../middleware/serve-static'
import type { ServeStaticOptions } from '../../middleware/serve-static'
import type { Env, MiddlewareHandler } from '../../types'
const logger = console;

export const serveStatic = <E extends Env = Env>(
  options: ServeStaticOptions<E> = {}
): MiddlewareHandler => {
  return async function serveStatic(c, next) {
    logger.debug(`>>> Entering serveStatic(c=<${typeof c}>,next=<${typeof next}>)`, { "event.action": "serveStatic" });
    const getContent = async (path: string) => {
      // @ts-ignore
      logger.debug(`>>> Entering getContent(path=<${typeof path}>)`, { "event.action": "getContent" });
      const file = Bun.file(path)
      logger.debug(`getContent(path=<${typeof path}>): file → <${typeof file}>`, { "event.action": "getContent" });
      logger.debug(`<<< Exiting getContent(path=<${typeof path}>)`, { "event.action": "getContent" });
      return (await file.exists()) ? file : null
    }
    const isDir = async (path: string) => {
      logger.debug(`>>> Entering isDir(path=<${typeof path}>)`, { "event.action": "isDir" });
      let isDir
      try {
        const stats = await stat(path)
        isDir = stats.isDirectory()
      } catch {}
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
