import { createNullObject } from '../utils'
const logger = console;

export const LABEL_REG_EXP_STR = '[^/]+'
export const ONLY_WILDCARD_REG_EXP_STR = '.*'
export const TAIL_WILDCARD_REG_EXP_STR = '(?:|/.*)'
export const PATH_ERROR = Symbol()

export type ParamAssocArray = [string, number][]
export interface Context {
  varIndex: number
}

const regExpMetaChars = new Set('.\\+*[^]$()')

/**
 * Sort order:
 * 1. literal
 * 2. special pattern (e.g. :label{[0-9]+})
 * 3. common label pattern (e.g. :label)
 * 4. wildcard
 */
function compareKey(a: string, b: string): number {
  logger.debug(`>>> Entering compareKey(a=<${typeof a}>,b=<${typeof b}>)`, { "event.action": "compareKey" });
  if (a.length === 1) {
    return b.length === 1 ? (a < b ? -1 : 1) : -1
  }
  if (b.length === 1) {
    return 1
  }

  // wildcard: the only wildcard (.*) precedes the tail wildcard
  if (a === ONLY_WILDCARD_REG_EXP_STR || a === TAIL_WILDCARD_REG_EXP_STR) {
    return b === TAIL_WILDCARD_REG_EXP_STR ? -1 : 1
  } else if (b === ONLY_WILDCARD_REG_EXP_STR || b === TAIL_WILDCARD_REG_EXP_STR) {
    return -1
  }

  // label
  if (a === LABEL_REG_EXP_STR) {
    return 1
  } else if (b === LABEL_REG_EXP_STR) {
    return -1
  }

  logger.debug(`<<< Exiting compareKey(a=<${typeof a}>,b=<${typeof b}>)`, { "event.action": "compareKey" });
  return a.length === b.length ? (a < b ? -1 : 1) : b.length - a.length
}

export class Node {
  // handler index of a dynamic path, or -1 for a static path terminal
  #index?: number
  #varIndex?: number
  #children: Record<string, Node> = createNullObject()

  insert(
    tokens: readonly string[],
    index: number,
    paramMap: ParamAssocArray,
    context: Context,
    isStatic: boolean
  ): void {
    logger.debug(`>>> Entering insert(tokens=<redacted>,index=${index},paramMap=<${typeof paramMap}>,context=<${typeof context}>,isStatic=${isStatic})`, { "event.action": "insert", "logrite.index": index, "logrite.isStatic": isStatic });
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    let node: Node = this
    for (let i = 0, len = tokens.length; i < len; i++) {
      const token = tokens[i]
      logger.warn(`insert(tokens=<redacted>,index=${index},paramMap=<${typeof paramMap}>,context=<${typeof context}>,isStatic=${isStatic}): token → <redacted>`, { "event.action": "insert", "logrite.index": index, "logrite.isStatic": isStatic });
      const pattern =
        token.length === 1
          ? token === '*'
            ? i === len - 1
              ? ['', '', ONLY_WILDCARD_REG_EXP_STR] // '*' matches to all the trailing paths
              : ['', '', LABEL_REG_EXP_STR]
            : null
          : token === '/*'
            ? ['', '', TAIL_WILDCARD_REG_EXP_STR] // '/path/to/*' is /\/path\/to(?:|/.*)$
            : token.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/)

      let nextNode: Node
      if (pattern) {
        const name = pattern[1]
        logger.debug(`insert(tokens=<redacted>,index=${index},paramMap=<${typeof paramMap}>,context=<${typeof context}>,isStatic=${isStatic}): name → <${typeof name}>`, { "event.action": "insert", "logrite.index": index, "logrite.isStatic": isStatic });
        let regexpStr = pattern[2] || LABEL_REG_EXP_STR
        if (name && pattern[2]) {
          if (regexpStr === '.*') {
            throw PATH_ERROR
          }
          regexpStr = regexpStr.replace(/^\((?!\?:)(?=[^)]+\)$)/, '(?:') // (a|b) => (?:a|b)
          if (/\((?!\?:)/.test(regexpStr)) {
            // prefix(?:a|b) is allowed, but prefix(a|b) is not
            throw PATH_ERROR
          }
          if (regexpStr.length === 1 && regExpMetaChars.has(regexpStr)) {
            // a single-char pattern like :x{.} is ambiguous with a literal character
            throw PATH_ERROR
          }
        }

        nextNode = node.#children[regexpStr]
        if (!nextNode) {
          if (regexpStr !== ONLY_WILDCARD_REG_EXP_STR && regexpStr !== TAIL_WILDCARD_REG_EXP_STR) {
            for (const k in node.#children) {
              if (
                // a single-char pattern coexists with single-char literals as a literal does
                (regexpStr.length > 1 || k.length > 1) &&
                k !== ONLY_WILDCARD_REG_EXP_STR &&
                k !== TAIL_WILDCARD_REG_EXP_STR
              ) {
                throw PATH_ERROR
              }
            }
          }
          nextNode = node.#children[regexpStr] = new Node()
        }
        if (name !== '') {
          nextNode.#varIndex ??= context.varIndex++
          paramMap.push([name, nextNode.#varIndex])
        }
      } else {
        nextNode = node.#children[token]
        if (!nextNode) {
          for (const k in node.#children) {
            if (
              k.length > 1 &&
              k !== ONLY_WILDCARD_REG_EXP_STR &&
              k !== TAIL_WILDCARD_REG_EXP_STR
            ) {
              throw PATH_ERROR
            }
          }
          nextNode = node.#children[token] = new Node()
        }
      }

      node = nextNode
    }

    if (node.#index !== undefined) {
      throw PATH_ERROR
    }
    node.#index = isStatic ? -1 : index
    logger.debug(`<<< Exiting insert(tokens=<redacted>,index=${index},paramMap=<${typeof paramMap}>,context=<${typeof context}>,isStatic=${isStatic})`, { "event.action": "insert", "logrite.index": index, "logrite.isStatic": isStatic });
  }

  buildRegExpStr(): string {
    logger.debug('>>> Entering buildRegExpStr()', { "event.action": "buildRegExpStr" });
    const childKeys = Object.keys(this.#children).sort(compareKey)

    logger.debug(`buildRegExpStr(): childKeys → <${typeof childKeys}>`, { "event.action": "buildRegExpStr" });
    const strList = childKeys
      .map((k) => {
        const c = this.#children[k]
        const childStr = c.buildRegExpStr()
        // an empty childStr means a static-only branch, which is handled by staticMap
        return childStr === ''
          ? ''
          : (typeof c.#varIndex === 'number'
              ? `(${k})@${c.#varIndex}`
              : regExpMetaChars.has(k)
                ? `\\${k}`
                : k) + childStr
      })
      .filter(Boolean)

    if (typeof this.#index === 'number' && this.#index !== -1) {
      strList.unshift(`#${this.#index}`)
    }

    if (strList.length === 0) {
      return ''
    }
    if (strList.length === 1) {
      return strList[0]
    }

    logger.debug('<<< Exiting buildRegExpStr()', { "event.action": "buildRegExpStr" });
    return '(?:' + strList.join('|') + ')'
  }
}
