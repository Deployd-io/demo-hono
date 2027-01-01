/**
 * @module
 * The preset that uses `LinearRouter`.
 */

import { HonoBase } from '../hono-base'
import type { HonoOptions } from '../hono-base'
import { LinearRouter } from '../router/linear-router'
import { SmartRouter } from '../router/smart-router'
import { TrieRouter } from '../router/trie-router'
import type { BlankEnv, BlankSchema, Env, Schema } from '../types'
const logger = console;

export class Hono<
  E extends Env = BlankEnv,
  S extends Schema = BlankSchema,
  BasePath extends string = '/',
> extends HonoBase<E, S, BasePath> {
  constructor(options: HonoOptions<E> = {}) {
    super(options)
    logger.debug(`>>> Entering constructor(options=<${typeof options}>)`, { "event.action": "constructor" });
    this.router = new SmartRouter({
      routers: [new LinearRouter(), new TrieRouter()],
    })
    logger.debug(`<<< Exiting constructor(options=<${typeof options}>)`, { "event.action": "constructor" });
  }
}
