/**
 * @module
 * Handler utility.
 */

import { COMPOSED_HANDLER } from './constants'
const logger = console;

export const isMiddleware = (handler: Function) => handler.length > 1
export const findTargetHandler = (handler: Function): Function => {
  logger.debug(`>>> Entering findTargetHandler(handler=<${typeof handler}>)`, { "event.action": "findTargetHandler" });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  logger.debug(`<<< Exiting findTargetHandler(handler=<${typeof handler}>)`, { "event.action": "findTargetHandler" });
  return (handler as any)[COMPOSED_HANDLER]
    ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
      findTargetHandler((handler as any)[COMPOSED_HANDLER])
    : handler
}
