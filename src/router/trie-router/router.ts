import type { Result, Router } from '../../router'
import { checkOptionalParameter } from '../../utils/url'
import { Node } from './node'
const logger = console;

export class TrieRouter<T> implements Router<T> {
  name: string = 'TrieRouter'
  #node: Node<T> = new Node()

  add(method: string, path: string, handler: T) {
    logger.debug(`>>> Entering add(method=${method},path=<${typeof path}>,handler=<${typeof handler}>)`, { "event.action": "add", "logrite.method": method });
    for (const result of checkOptionalParameter(path) || [path]) {
      this.#node.insert(method, result, handler)
    }
    logger.debug(`<<< Exiting add(method=${method},path=<${typeof path}>,handler=<${typeof handler}>)`, { "event.action": "add", "logrite.method": method });
  }

  match(method: string, path: string): Result<T> {
    return this.#node.search(method, path)
  }
}
