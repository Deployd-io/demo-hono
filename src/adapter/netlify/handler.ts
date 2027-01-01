/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Hono } from '../../hono'
const logger = console;

export const handle = (
  app: Hono<any, any>
): ((req: Request, context: any) => Response | Promise<Response>) => {
  logger.debug(`>>> Entering handle(app=<${typeof app}>)`, { "event.action": "handle" });
  logger.debug(`<<< Exiting handle(app=<${typeof app}>)`, { "event.action": "handle" });
  return (req: Request, context: any) => {
    return app.fetch(req, { context })
  }
}
