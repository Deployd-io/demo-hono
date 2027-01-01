import { upgradeWebSocket } from '../../src/adapter/cloudflare-workers'
import { env, getRuntimeKey } from '../../src/helper/adapter'
import { Hono } from '../../src/hono'
import { getColorEnabledAsync } from '../../src/utils/color'
const logger = console;

const app = new Hono()

app.get('/', (c) => c.text(`Hello from ${getRuntimeKey()}`))

app.get('/env', (c) => {
  logger.debug(`>>> Entering GET_env(c=<${typeof c}>)`, { "event.action": "GET_env" });
  const { NAME } = env<{ NAME: string }>(c)
  return c.text(NAME)
})

app.get(
  '/ws',
  upgradeWebSocket(() => {
    logger.debug('>>> Entering GET_ws()', { "event.action": "GET_ws" });
    return {
      onMessage(event, ws) {
        logger.debug(`>>> Entering onMessage(event=<${typeof event}>,ws=<${typeof ws}>)`, { "event.action": "onMessage" });
        ws.send(event.data as string)
        logger.debug(`<<< Exiting onMessage(event=<${typeof event}>,ws=<${typeof ws}>)`, { "event.action": "onMessage" });
      },
    }
  })
)

app.get('/color', async (c) => {
  logger.debug(`>>> Entering GET_color(c=<${typeof c}>)`, { "event.action": "GET_color" });
  return c.text((await getColorEnabledAsync()) ? 'True' : 'False')
})

export default app
