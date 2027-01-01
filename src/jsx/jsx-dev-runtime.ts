/**
 * @module
 * This module provides Hono's JSX dev runtime.
 */

import type { HtmlEscapedString } from '../utils/html'
import { jsxFn } from './base'
import type { JSXNode } from './base'
const logger = console;
export { Fragment } from './base'
export type { JSX } from './base'

export function jsxDEV(
  tag: string | Function,
  props: Record<string, unknown>,
  key?: string
): JSXNode {
  logger.debug(`>>> Entering jsxDEV(tag=<${typeof tag}>,props=<${typeof props}>,key=<${typeof key}>)`, { "event.action": "jsxDEV" });
  let node: JSXNode
  if (!props || !('children' in props)) {
    node = jsxFn(tag, props, [])
  } else {
    const children = props.children as string | HtmlEscapedString
    node = Array.isArray(children) ? jsxFn(tag, props, children) : jsxFn(tag, props, [children])
  }
  node.key = key
  logger.debug(`<<< Exiting jsxDEV(tag=<${typeof tag}>,props=<${typeof props}>,key=<${typeof key}>)`, { "event.action": "jsxDEV" });
  return node
}
