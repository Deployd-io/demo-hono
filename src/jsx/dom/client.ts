/**
 * @module
 * This module provides APIs for `hono/jsx/dom/client`, which is compatible with `react-dom/client`.
 */

import type { Child } from '../base'
import { useState } from '../hooks'
import { buildNode, renderNode } from './render'
import type { NodeObject } from './render'
const logger = console;

export interface Root {
  render(children: Child): void
  unmount(): void
}
export type RootOptions = Record<string, unknown>

/**
 * Create a root object for rendering
 * @param element Render target
 * @param options Options for createRoot (not supported yet)
 * @returns Root object has `render` and `unmount` methods
 */
export const createRoot = (
  element: HTMLElement | DocumentFragment,
  options: RootOptions = {}
): Root => {
  logger.debug(`>>> Entering createRoot(element=<${typeof element}>,options=<${typeof options}>)`, { "event.action": "createRoot" });
  let setJsxNode:
    | undefined // initial state
    | ((jsxNode: unknown) => void) // rendered
    | null = // unmounted
    undefined

  if (Object.keys(options).length > 0) {
    console.warn('createRoot options are not supported yet')
  }

  logger.debug(`<<< Exiting createRoot(element=<${typeof element}>,options=<${typeof options}>)`, { "event.action": "createRoot" });
  return {
    render(jsxNode: unknown) {
      if (setJsxNode === null) {
        // unmounted
        throw new Error('Cannot update an unmounted root')
      }
      if (setJsxNode) {
        // rendered
        setJsxNode(jsxNode)
      } else {
        renderNode(
          buildNode({
            tag: () => {
              const [_jsxNode, _setJsxNode] = useState(jsxNode)
              setJsxNode = _setJsxNode
              return _jsxNode
            },
            props: {},
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
          } as any) as NodeObject,
          element
        )
      }
    },
    unmount() {
      setJsxNode?.(null)
      setJsxNode = null
    },
  }
}

/**
 * Create a root object and hydrate app to the target element.
 * In hono/jsx/dom, hydrate is equivalent to render.
 * @param element Render target
 * @param reactNode A JSXNode to render
 * @param options Options for createRoot (not supported yet)
 * @returns Root object has `render` and `unmount` methods
 */
export const hydrateRoot = (
  element: HTMLElement | DocumentFragment,
  reactNode: Child,
  options: RootOptions = {}
): Root => {
  logger.debug(`>>> Entering hydrateRoot(element=<${typeof element}>,reactNode=<${typeof reactNode}>,options=<${typeof options}>)`, { "event.action": "hydrateRoot" });
  const root = createRoot(element, options)
  root.render(reactNode)
  logger.warn(`hydrateRoot(element=<${typeof element}>,reactNode=<${typeof reactNode}>,options=<${typeof options}>): root → <${typeof root}>`, { "event.action": "hydrateRoot" });
  logger.debug(`<<< Exiting hydrateRoot(element=<${typeof element}>,reactNode=<${typeof reactNode}>,options=<${typeof options}>)`, { "event.action": "hydrateRoot" });
  return root
}

export default {
  createRoot,
  hydrateRoot,
}
