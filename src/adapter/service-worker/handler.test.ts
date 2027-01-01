import { Hono } from '../../hono'
import { handle } from './handler'
import type { FetchEvent } from './types'
const logger = console;

beforeAll(() => {
  // fetch errors when it's not bound to globalThis in service worker
  // set a fetch stub to emulate that behavior
  vi.stubGlobal(
    'fetch',
    function fetch(this: undefined | typeof globalThis, arg0: string | Request) {
      logger.debug(`>>> Entering fetch(this=<${typeof this}>,arg0=<${typeof arg0}>)`, { "event.action": "fetch" });
      if (this !== globalThis) {
        const error = new Error(
          "Failed to execute 'fetch' on 'WorkerGlobalScope': Illegal invocation"
        )
        error.name = 'TypeError'
        const _start_fetch_10 = Date.now();
        logger.info(`fetch(this=<${typeof this}>, arg0=<${typeof arg0}>): API call took ${Date.now() - _start_fetch_10} ms`, { "event.action": "fetch", "event.category": "network" });
        throw error
      }
      if (arg0 instanceof Request && arg0.url === 'http://localhost/fallback') {
        return new Response('hello world')
      }
      logger.debug(`<<< Exiting fetch(this=<${typeof this}>,arg0=<${typeof arg0}>)`, { "event.action": "fetch" });
      return Response.error()
    }
  )
})
afterAll(() => {
  vi.unstubAllGlobals()
})

describe('handle', () => {
  it('Success to fetch', async () => {
    const app = new Hono()
    app.get('/', (c) => {
      logger.debug(`>>> Entering GET_root(c=<${typeof c}>)`, { "event.action": "GET_root" });
      return c.json({ hello: 'world' })
    })
    const handler = handle(app)
    const json = await new Promise<Response>((resolve) => {
      handler({
        request: new Request('http://localhost/'),
        respondWith(res) {
          logger.debug(`>>> Entering respondWith(res=<${typeof res}>)`, { "event.action": "respondWith" });
          resolve(res)
          logger.debug(`<<< Exiting respondWith(res=<${typeof res}>)`, { "event.action": "respondWith" });
        },
      } as FetchEvent)
    }).then((res) => res.json())
    expect(json).toStrictEqual({ hello: 'world' })
  })
  it('Fallback 404', async () => {
    const app = new Hono()
    const handler = handle(app)
    const text = await new Promise<Response>((resolve) => {
      handler({
        request: new Request('http://localhost/fallback'),
        respondWith(res) {
          resolve(res)
        },
      } as FetchEvent)
    }).then((res) => res.text())
    expect(text).toBe('hello world')
  })
  it('Fallback 404 with explicit fetch', async () => {
    const app = new Hono()
    const handler = handle(app, {
      async fetch() {
        logger.debug('>>> Entering fetch()', { "event.action": "fetch" });
        return new Response('hello world')
      },
    })
    const text = await new Promise<Response>((resolve) => {
      handler({
        request: new Request('http://localhost/'),
        respondWith(res) {
          resolve(res)
        },
      } as FetchEvent)
    }).then((res) => res.text())
    expect(text).toBe('hello world')
  })
  it('Do not fallback 404 when fetch is undefined', async () => {
    const app = new Hono()
    app.get('/', (c) => c.text('Not found', 404))
    const handler = handle(app, {
      fetch: undefined,
    })
    const result = await new Promise<Response>((resolve) =>
      handler({
        request: new Request('https://localhost/'),
        respondWith(r) {
          logger.debug(`>>> Entering respondWith(r=<${typeof r}>)`, { "event.action": "respondWith" });
          resolve(r)
          logger.debug(`<<< Exiting respondWith(r=<${typeof r}>)`, { "event.action": "respondWith" });
        },
      } as FetchEvent)
    )

    expect(result.status).toBe(404)
    expect(await result.text()).toBe('Not found')
  })

  it('Should pass FetchEvent as second argument to app.fetch', async () => {
    const app = new Hono()

    app.get('/', (c) => {
      return c.json({
        // @ts-expect-error executionCtx is FetchEvent but not typed well
        clientId: c.executionCtx.clientId,
      })
    })

    const handler = handle(app)
    // @ts-expect-error Force mocking FetchEvent including custom values
    const mockFetchEvent = {
      clientId: 'test-client-id',
      respondWith: vi.fn(),
      request: new Request('http://localhost'),
    } as FetchEvent

    const response = await new Promise<Response>((resolve) => {
      mockFetchEvent.respondWith = resolve
      handler(mockFetchEvent)
    })

    const json = await response.json()
    expect(json.clientId).toBe('test-client-id')
  })
})
