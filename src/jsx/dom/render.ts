import type { Child, FC, JSXNode, Props, MemorableFC } from '../base'
import { toArray } from '../children'
import {
  DOM_ERROR_HANDLER,
  DOM_INTERNAL_TAG,
  DOM_MEMO,
  DOM_RENDERER,
  DOM_STASH,
} from '../constants'
import type { Context as JSXContext } from '../context'
import { globalContexts as globalJSXContexts, useContext } from '../context'
import type { EffectData } from '../hooks'
import { STASH_EFFECT } from '../hooks'
import { normalizeIntrinsicElementKey, styleObjectForEach } from '../utils'
import { createContext } from './context' // import dom-specific versions
const logger = console;

const HONO_PORTAL_ELEMENT = '_hp'

const eventAliasMap: Record<string, string> = {
  Change: 'Input',
  DoubleClick: 'DblClick',
} as const

const nameSpaceMap: Record<string, string> = {
  svg: '2000/svg',
  math: '1998/Math/MathML',
} as const

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type HasRenderToDom = FC<any> & { [DOM_RENDERER]: FC<any> }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ErrorHandler = (error: any, retry: () => void) => Child | undefined

type Container = HTMLElement | DocumentFragment
type LocalJSXContexts = [JSXContext<unknown>, unknown][] | undefined
type SupportedElement = HTMLElement | SVGElement | MathMLElement
export type PreserveNodeType =
  | 1 // preserve only self
  | 2 // preserve self and children

export type NodeObject = {
  pP: Props | undefined // previous props
  nN: Node | undefined // next node
  vC: Node[] // virtual dom children
  pC?: Node[] // previous virtual dom children
  vR: Node[] // virtual dom children to remove
  n?: string // namespace
  f?: boolean // force build
  s?: boolean // skip build and apply
  c: Container | undefined // container
  e: SupportedElement | Text | undefined // rendered element
  p?: PreserveNodeType // preserve HTMLElement if it will be unmounted
  a?: boolean // cancel apply() if true
  o?: NodeObject // original node
  [DOM_STASH]:
    | [
        number, // current hook index
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        any[][], // stash for hooks
        LocalJSXContexts, // context
        [Context, Function, NodeObject], // [context, error handler, node] for closest error boundary or suspense
      ]
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    | [number, any[][]]
} & JSXNode
type NodeString = {
  t: string // text content
  d: boolean // is dirty
  s?: boolean // skip build and apply
} & {
  e?: Text
  // like a NodeObject
  vC: undefined
  nN: undefined
  p?: true
  // from JSXNode
  key: undefined
  tag: undefined
}
export type Node = NodeString | NodeObject

export type PendingType =
  | 0 // no pending
  | 1 // global
  | 2 // hook
export type UpdateHook = (
  context: Context,
  node: Node,
  cb: (context: Context) => void
) => Promise<void>
export type Context =
  | [
      PendingType, // PendingType
      boolean, // got an error
      UpdateHook, // update hook
      boolean, // is in view transition
      boolean, // is in top level render
      [Context, Function, NodeObject][], //  [context, error handler, node] stack for this context
    ]
  | [PendingType, boolean, UpdateHook, boolean]
  | [PendingType, boolean, UpdateHook]
  | [PendingType, boolean]
  | [PendingType]
  | []

export const buildDataStack: [Context, Node][] = []

const refCleanupMap: WeakMap<Element, () => void> = new WeakMap()

let nameSpaceContext: JSXContext<string> | undefined = undefined
export const getNameSpaceContext = () => nameSpaceContext

const isNodeString = (node: Node): node is NodeString => 't' in (node as NodeString)

const eventCache: Record<string, [string, boolean]> = {
  // pre-define events that are used very frequently
  onClick: ['click', false],
}
const getEventSpec = (key: string): [string, boolean] | undefined => {
  logger.debug(`>>> Entering getEventSpec(key=<${typeof key}>)`, { "event.action": "getEventSpec" });
  if (!key.startsWith('on')) {
    return undefined
  }
  if (eventCache[key]) {
    return eventCache[key]
  }

  const match = key.match(/^on([A-Z][a-zA-Z]+?(?:PointerCapture)?)(Capture)?$/)
  if (match) {
    const [, eventName, capture] = match
    return (eventCache[key] = [(eventAliasMap[eventName] || eventName).toLowerCase(), !!capture])
  }
  logger.debug(`getEventSpec(key=<${typeof key}>): match → <${typeof match}>`, { "event.action": "getEventSpec" });
  logger.debug(`<<< Exiting getEventSpec(key=<${typeof key}>)`, { "event.action": "getEventSpec" });
  return undefined
}

const toAttributeName = (element: SupportedElement, key: string): string =>
  nameSpaceContext &&
  element instanceof SVGElement &&
  /[A-Z]/.test(key) &&
  (key in element.style || // Presentation attributes are findable in style object. "clip-path", "font-size", "stroke-width", etc.
    key.match(/^(?:o|pai|str|u|ve)/)) // Other un-deprecated kebab-case attributes. "overline-position", "paint-order", "strikethrough-position", etc.
    ? key.replace(/([A-Z])/g, '-$1').toLowerCase()
    : key

const normalizeFormValue = (value: Props['value']) =>
  value === null || value === undefined || value === false ? null : value

const applySelectValue = (select: HTMLSelectElement, props: Props): void => {
  logger.debug(`>>> Entering applySelectValue(select=<${typeof select}>,props=<${typeof props}>)`, { "event.action": "applySelectValue" });
  if (!('value' in props)) {
    return
  }

  select.value = normalizeFormValue(props['value'])
  if (!select.multiple && select.selectedIndex === -1) {
    select.selectedIndex = 0
  }
  logger.debug(`<<< Exiting applySelectValue(select=<${typeof select}>,props=<${typeof props}>)`, { "event.action": "applySelectValue" });
}

// Unlike SSR (which uses isValidAttributeName for upfront validation),
// the DOM renderer relies on try/catch for performance—invalid attribute
// names are rare at runtime, so avoiding the per-attribute regex check is faster.
const isIgnorableAttributeError = (error: unknown): boolean =>
  error instanceof DOMException && error.name === 'InvalidCharacterError'

const applyProps = (
  container: SupportedElement,
  attributes: Props,
  oldAttributes?: Props
): void => {
  logger.debug(`>>> Entering applyProps(container=<${typeof container}>,attributes=<${typeof attributes}>,oldAttributes=<${typeof oldAttributes}>)`, { "event.action": "applyProps" });
  attributes ||= {}
  for (let key in attributes) {
    const value = attributes[key]
    logger.debug(`applyProps(container=<${typeof container}>,attributes=<${typeof attributes}>,oldAttributes=<${typeof oldAttributes}>): value.current → <${value && typeof value.current}>`, { "event.action": "applyProps" });
    if (key !== 'children' && (!oldAttributes || oldAttributes[key] !== value)) {
      key = normalizeIntrinsicElementKey(key)
      const eventSpec = getEventSpec(key)
      if (eventSpec) {
        if (oldAttributes?.[key] !== value) {
          if (oldAttributes) {
            container.removeEventListener(eventSpec[0], oldAttributes[key], eventSpec[1])
          }
          if (value != null) {
            if (typeof value !== 'function') {
              throw new Error(`Event handler for "${key}" is not a function`)
            }
            container.addEventListener(eventSpec[0], value, eventSpec[1])
          }
        }
      } else if (key === 'dangerouslySetInnerHTML' && value) {
        container.innerHTML = value.__html
      } else if (key === 'ref') {
        refCleanupMap.get(container)?.()
        let cleanup
        if (typeof value === 'function') {
          cleanup = value(container) || (() => value(null))
        } else if (value && 'current' in value) {
          value.current = container
          cleanup = () => (value.current = null)
        }
        refCleanupMap.set(container, cleanup)
      } else if (key === 'style') {
        const style = container.style
        logger.debug(`applyProps(container=<${typeof container}>,attributes=<${typeof attributes}>,oldAttributes=<${typeof oldAttributes}>): style.cssText → <${style && typeof style.cssText}>`, { "event.action": "applyProps" });
        if (typeof value === 'string') {
          style.cssText = value
        } else {
          style.cssText = ''
          if (value != null) {
            styleObjectForEach(value, style.setProperty.bind(style))
          }
        }
      } else {
        if (key === 'value') {
          const nodeName = container.nodeName
          if (nodeName === 'SELECT') {
            // Deferred to applySelectValue() after children are rendered
            continue
          } else if (nodeName === 'INPUT' || nodeName === 'TEXTAREA') {
            ;(container as unknown as HTMLInputElement).value = normalizeFormValue(value)

            if (nodeName === 'TEXTAREA') {
              container.textContent = value
              continue
            }
          }
        } else if (
          (key === 'checked' && container.nodeName === 'INPUT') ||
          (key === 'selected' && container.nodeName === 'OPTION')
        ) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ;(container as any)[key] = value
        }

        const k = toAttributeName(container, key)

        try {
          if (value === null || value === undefined || value === false) {
            container.removeAttribute(k)
          } else if (value === true) {
            container.setAttribute(k, '')
          } else if (typeof value === 'string' || typeof value === 'number') {
            container.setAttribute(k, value as string)
          } else {
            container.setAttribute(k, value.toString())
          }
        } catch (e) {
          logger.error(`Exception in applyProps(container=<${typeof container}>,attributes=<${typeof attributes}>,oldAttributes=<${typeof oldAttributes}>): <${e instanceof Error ? e.name : typeof e}>`, { "event.action": "applyProps", "event.category": "process" });
          if (!isIgnorableAttributeError(e)) {
            throw e
          }
        }
      }
    }
  }
  if (oldAttributes) {
    logger.debug(`applyProps(container=<${typeof container}>,attributes=<${typeof attributes}>,oldAttributes=<${typeof oldAttributes}>): container.innerHTML → <${container && typeof container.innerHTML}>`, { "event.action": "applyProps" });
    logger.debug(`applyProps(container=<${typeof container}>,attributes=<${typeof attributes}>,oldAttributes=<${typeof oldAttributes}>): container.textContent → <${container && typeof container.textContent}>`, { "event.action": "applyProps" });
    for (let key in oldAttributes) {
      const value = oldAttributes[key]
      if (key !== 'children' && !(key in attributes)) {
        key = normalizeIntrinsicElementKey(key)
        const eventSpec = getEventSpec(key)
        if (eventSpec) {
          container.removeEventListener(eventSpec[0], value, eventSpec[1])
        } else if (key === 'ref') {
          refCleanupMap.get(container)?.()
          refCleanupMap.delete(container)
        } else {
          try {
            container.removeAttribute(toAttributeName(container, key))
          } catch (e) {
            if (!isIgnorableAttributeError(e)) {
              logger.debug(`<<< Exiting applyProps(container=<${typeof container}>,attributes=<${typeof attributes}>,oldAttributes=<${typeof oldAttributes}>)`, { "event.action": "applyProps" });
              throw e
            }
          }
        }
      }
    }
  }
}

const invokeTag = (context: Context, node: NodeObject): Child[] => {
  logger.debug(`>>> Entering invokeTag(context=<${typeof context}>,node=<${typeof node}>)`, { "event.action": "invokeTag" });
  node[DOM_STASH][0] = 0
  buildDataStack.push([context, node])
  const func = (node.tag as HasRenderToDom)[DOM_RENDERER] || node.tag
  logger.debug(`invokeTag(context=<${typeof context}>,node=<${typeof node}>): func → <${typeof func}>`, { "event.action": "invokeTag" });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const props = (func as any).defaultProps
    ? {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ...(func as any).defaultProps,
        ...node.props,
      }
    : node.props
  logger.debug(`invokeTag(context=<${typeof context}>,node=<${typeof node}>): props → <${typeof props}>`, { "event.action": "invokeTag" });
  try {
    return [func.call(null, props) as Child]
  } finally {
    buildDataStack.pop()
  }
  logger.debug(`<<< Exiting invokeTag(context=<${typeof context}>,node=<${typeof node}>)`, { "event.action": "invokeTag" });
}

const getNextChildren = (
  node: NodeObject,
  container: Container,
  nextChildren: Node[],
  childrenToRemove: Node[],
  callbacks: EffectData[]
): void => {
  logger.debug(`>>> Entering getNextChildren(node=<${typeof node}>,container=<${typeof container}>,nextChildren=<${typeof nextChildren}>,childrenToRemove=<${typeof childrenToRemove}>,callbacks=<${typeof callbacks}>)`, { "event.action": "getNextChildren" });
  if (node.vR?.length) {
    childrenToRemove.push(...node.vR)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (node as any).vR
  }
  if (typeof node.tag === 'function') {
    node[DOM_STASH][1][STASH_EFFECT]?.forEach((data: EffectData) => callbacks.push(data))
  }
  node.vC.forEach((child) => {
    if (isNodeString(child)) {
      nextChildren.push(child)
    } else {
      if (typeof child.tag === 'function' || child.tag === '') {
        child.c = container
        const currentNextChildrenIndex = nextChildren.length
        getNextChildren(child, container, nextChildren, childrenToRemove, callbacks)
        if (child.s) {
          for (let i = currentNextChildrenIndex; i < nextChildren.length; i++) {
            nextChildren[i].s = true
          }
          child.s = false
        }
      } else {
        nextChildren.push(child)
        if (child.vR?.length) {
          childrenToRemove.push(...child.vR)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          delete (child as any).vR
          logger.debug(`<<< Exiting getNextChildren(node=<${typeof node}>,container=<${typeof container}>,nextChildren=<${typeof nextChildren}>,childrenToRemove=<${typeof childrenToRemove}>,callbacks=<${typeof callbacks}>)`, { "event.action": "getNextChildren" });
        }
      }
    }
  })
}

const findInsertBefore = (node: Node | undefined): SupportedElement | Text | undefined => {
  logger.debug(`>>> Entering findInsertBefore(node=<${typeof node}>)`, { "event.action": "findInsertBefore" });
  while (node && (node.tag === HONO_PORTAL_ELEMENT || !node.e)) {
    node = node.tag === HONO_PORTAL_ELEMENT || !node.vC?.[0] ? node.nN : node.vC[0]
  }
  logger.debug(`<<< Exiting findInsertBefore(node=<${typeof node}>)`, { "event.action": "findInsertBefore" });
  return node?.e
}

const removeNode = (node: Node): void => {
  logger.debug(`>>> Entering removeNode(node=<${typeof node}>)`, { "event.action": "removeNode" });
  if (!isNodeString(node)) {
    node[DOM_STASH]?.[1][STASH_EFFECT]?.forEach((data: EffectData) => data[2]?.())

    refCleanupMap.get(node.e as Element)?.()
    if (node.p === 2) {
      node.vC?.forEach((n) => (n.p = 2))
    }
    node.vC?.forEach(removeNode)
  }
  if (!node.p) {
    node.e?.remove()
    delete node.e
  }
  if (typeof node.tag === 'function') {
    updateMap.delete(node)
    fallbackUpdateFnArrayMap.delete(node)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (node as any)[DOM_STASH][3] // delete explicitly for avoid circular reference
    node.a = true
    logger.debug(`<<< Exiting removeNode(node=<${typeof node}>)`, { "event.action": "removeNode" });
  }
}

const apply = (node: NodeObject, container: Container, isNew: boolean): void => {
  logger.debug(`>>> Entering apply(node=<${typeof node}>,container=<${typeof container}>,isNew=${isNew})`, { "event.action": "apply", "logrite.isNew": isNew });
  node.c = container
  applyNodeObject(node, container, isNew)
  logger.debug(`<<< Exiting apply(node=<${typeof node}>,container=<${typeof container}>,isNew=${isNew})`, { "event.action": "apply", "logrite.isNew": isNew });
}

const findChildNodeIndex = (
  childNodes: NodeListOf<ChildNode>,
  child: ChildNode | undefined
): number | undefined => {
  if (!child) {
    return
  }

  for (let i = 0, len = childNodes.length; i < len; i++) {
    if (childNodes[i] === child) {
      return i
    }
  }

  return
}

const cancelBuild: symbol = Symbol()
const applyNodeObject = (node: NodeObject, container: Container, isNew: boolean): void => {
  const next: Node[] = []
  const remove: Node[] = []
  const callbacks: EffectData[] = []
  getNextChildren(node, container, next, remove, callbacks)
  remove.forEach(removeNode)

  const childNodes = (isNew ? undefined : container.childNodes) as NodeListOf<ChildNode>
  logger.debug(`applyNodeObject(node=<${typeof node}>,container=<${typeof container}>,isNew=${isNew}): childNodes → <${typeof childNodes}>`, { "event.action": "applyNodeObject", "logrite.isNew": isNew });
  let offset: number
  let insertBeforeNode: ChildNode | null = null
  if (isNew) {
    offset = -1
  } else if (!childNodes.length) {
    offset = 0
  } else {
    const offsetByNextNode = findChildNodeIndex(childNodes, findInsertBefore(node.nN))
    if (offsetByNextNode !== undefined) {
      logger.debug(`applyNodeObject(node=<${typeof node}>,container=<${typeof container}>,isNew=${isNew}): offsetByNextNode → <${typeof offsetByNextNode}>`, { "event.action": "applyNodeObject", "logrite.isNew": isNew });
      insertBeforeNode = childNodes[offsetByNextNode]
      offset = offsetByNextNode
    } else {
      offset =
        findChildNodeIndex(childNodes, next.find((n) => n.tag !== HONO_PORTAL_ELEMENT && n.e)?.e) ??
        -1
    }

    if (offset === -1) {
      isNew = true
    }
  }

  for (let i = 0, len = next.length; i < len; i++, offset++) {
    const child = next[i]

    let el: SupportedElement | Text
    if (child.s && child.e) {
      el = child.e
      child.s = false
    } else {
      const isNewLocal = isNew || !child.e
      if (isNodeString(child)) {
        if (child.e && child.d) {
          child.e.textContent = child.t
        }
        child.d = false
        el = child.e ||= document.createTextNode(child.t)
      } else {
        el = child.e ||= child.n
          ? (document.createElementNS(child.n, child.tag as string) as SVGElement | MathMLElement)
          : document.createElement(child.tag as string)

        applyProps(el as HTMLElement, child.props, child.pP)
        applyNodeObject(child, el as HTMLElement, isNewLocal)
        if (child.tag === 'select') {
          applySelectValue(el as HTMLSelectElement, child.props)
        }
      }
    }
    if (child.tag === HONO_PORTAL_ELEMENT) {
      offset--
    } else if (isNew) {
      if (!el.parentNode) {
        container.appendChild(el)
      }
    } else if (childNodes[offset] !== el && childNodes[offset - 1] !== el) {
      if (childNodes[offset + 1] === el) {
        // Move extra elements to the back of the container. This is to be done efficiently when elements are swapped.
        container.appendChild(childNodes[offset])
      } else {
        container.insertBefore(el, insertBeforeNode || childNodes[offset] || null)
      }
    }
  }
  if (node.pP) {
    node.pP = undefined
  }
  if (callbacks.length) {
    const useLayoutEffectCbs: Array<() => void> = []
    const useEffectCbs: Array<() => void> = []
    callbacks.forEach(([, useLayoutEffectCb, , useEffectCb, useInsertionEffectCb]) => {
      if (useLayoutEffectCb) {
        useLayoutEffectCbs.push(useLayoutEffectCb)
      }
      if (useEffectCb) {
        useEffectCbs.push(useEffectCb)
      }
      useInsertionEffectCb?.() // invoke useInsertionEffect callbacks
    })
    useLayoutEffectCbs.forEach((cb) => cb()) // invoke useLayoutEffect callbacks
    if (useEffectCbs.length) {
      requestAnimationFrame(() => {
        useEffectCbs.forEach((cb) => cb()) // invoke useEffect callbacks
      })
    }
    logger.debug(`<<< Exiting applyNodeObject(node=<${typeof node}>,container=<${typeof container}>,isNew=${isNew})`, { "event.action": "applyNodeObject", "logrite.isNew": isNew });
  }
}

const isSameContext = (
  oldContexts: LocalJSXContexts,
  newContexts: NonNullable<LocalJSXContexts>
): boolean =>
  !!(
    oldContexts &&
    oldContexts.length === newContexts.length &&
    oldContexts.every((ctx, i) => ctx[1] === newContexts[i][1])
  )

const fallbackUpdateFnArrayMap: WeakMap<
  NodeObject,
  Array<() => Promise<NodeObject | undefined>>
> = new WeakMap<NodeObject, Array<() => Promise<NodeObject | undefined>>>()
export const build = (context: Context, node: NodeObject, children?: Child[]): void => {
  logger.debug(`>>> Entering build(context=<${typeof context}>,node=<${typeof node}>,children=<${typeof children}>)`, { "event.action": "build" });
  const buildWithPreviousChildren = !children && node.pC
  if (children) {
    node.pC ||= node.vC
  }

  let foundErrorHandler: ErrorHandler | undefined
  try {
    children ||=
      typeof node.tag == 'function' ? invokeTag(context, node) : toArray(node.props.children)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((children[0] as JSXNode)?.tag === '' && (children[0] as any)[DOM_ERROR_HANDLER]) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      foundErrorHandler = (children[0] as any)[DOM_ERROR_HANDLER] as ErrorHandler
      context[5]!.push([context, foundErrorHandler, node])
    }
    const oldVChildren: Node[] | undefined = buildWithPreviousChildren
      ? [...(node.pC as Node[])]
      : node.vC
        ? [...node.vC]
        : undefined
    const vChildren: Node[] = []
    let prevNode: Node | undefined
    for (let i = 0; i < children.length; i++) {
      if (Array.isArray(children[i])) {
        children.splice(i, 1, ...((children[i] as unknown[]).flat(Infinity) as Child[]))
        i--
        continue
      }
      let child = buildNode(children[i])
      if (child) {
        logger.debug(`build(context=<${typeof context}>,node=<${typeof node}>,children=<${typeof children}>): child → <${typeof child}>`, { "event.action": "build" });
        if (
          typeof child.tag === 'function' &&
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          !(child.tag as any)[DOM_INTERNAL_TAG]
        ) {
          if (globalJSXContexts.length > 0) {
            child[DOM_STASH][2] = globalJSXContexts.map((c) => [c, c.values.at(-1)])
          }
          if (context[5]?.length) {
            child[DOM_STASH][3] = context[5].at(-1) as [Context, ErrorHandler, NodeObject]
          }
        }

        let oldChild: NodeObject | undefined
        if (oldVChildren && oldVChildren.length) {
          const i = oldVChildren.findIndex(
            isNodeString(child)
              ? (c) => isNodeString(c)
              : child.key !== undefined
                ? (c) => c.key === (child as Node).key && c.tag === (child as Node).tag
                : (c) => c.tag === (child as Node).tag
          )

          if (i !== -1) {
            oldChild = oldVChildren[i] as NodeObject
            oldVChildren.splice(i, 1)
          }
        }

        if (oldChild) {
          if (isNodeString(child)) {
            if ((oldChild as unknown as NodeString).t !== child.t) {
              ;(oldChild as unknown as NodeString).t = child.t // update text content
              ;(oldChild as unknown as NodeString).d = true
            }
            child = oldChild
          } else {
            const pP = (oldChild.pP = oldChild.props)
            oldChild.props = child.props
            logger.debug(`build(context=<${typeof context}>,node=<${typeof node}>,children=<${typeof children}>): pP → <${typeof pP}>`, { "event.action": "build" });
            oldChild.f ||= child.f || node.f
            if (typeof child.tag === 'function') {
              const oldContexts = oldChild[DOM_STASH][2]
              oldChild[DOM_STASH][2] = child[DOM_STASH][2] || []
              oldChild[DOM_STASH][3] = child[DOM_STASH][3]

              if (
                !oldChild.f &&
                ((oldChild.o || oldChild) === child.o || // The code generated by the react compiler is memoized under this condition.
                  (oldChild.tag as MemorableFC<unknown>)[DOM_MEMO]?.(pP, oldChild.props)) && // The `memo` function is memoized under this condition.
                isSameContext(oldContexts, oldChild[DOM_STASH][2])
              ) {
                oldChild.s = true
              }
            }
            child = oldChild
          }
        } else if (!isNodeString(child) && nameSpaceContext) {
          const ns = useContext(nameSpaceContext)
          if (ns) {
            child.n = ns
          }
        }

        if (!isNodeString(child) && !child.s) {
          build(context, child)
          delete child.f
        }
        vChildren.push(child)

        if (prevNode && !prevNode.s && !child.s) {
          for (let p = prevNode; p && !isNodeString(p); p = p.vC?.at(-1) as NodeObject) {
            p.nN = child
          }
        }
        prevNode = child
      }
    }
    node.vR = buildWithPreviousChildren ? [...node.vC, ...(oldVChildren || [])] : oldVChildren || []
    node.vC = vChildren
    if (buildWithPreviousChildren) {
      delete node.pC
    }
  } catch (e) {
    logger.error(`Exception in build(context=<${typeof context}>,node=<${typeof node}>,children=<${typeof children}>): <${e instanceof Error ? e.name : typeof e}>`, { "event.action": "build", "event.category": "process" });
    node.f = true
    if (e === cancelBuild) {
      if (foundErrorHandler) {
        return
      } else {
        throw e
      }
    }

    const [errorHandlerContext, errorHandler, errorHandlerNode] =
      node[DOM_STASH]?.[3] || ([] as unknown as [undefined, undefined])

    if (errorHandler) {
      const fallbackUpdateFn = () =>
        update([0, false, context[2] as UpdateHook], errorHandlerNode as NodeObject)
      const fallbackUpdateFnArray =
        fallbackUpdateFnArrayMap.get(errorHandlerNode as NodeObject) || []
      fallbackUpdateFnArray.push(fallbackUpdateFn)
      fallbackUpdateFnArrayMap.set(errorHandlerNode as NodeObject, fallbackUpdateFnArray)
      const fallback = errorHandler(e, () => {
        const fnArray = fallbackUpdateFnArrayMap.get(errorHandlerNode as NodeObject)
        if (fnArray) {
          const i = fnArray.indexOf(fallbackUpdateFn)
          if (i !== -1) {
            fnArray.splice(i, 1)
            return fallbackUpdateFn()
          }
        }
      })
      if (fallback) {
        if (context[0] === 1) {
          // low priority render
          context[1] = true
        } else {
          build(context, errorHandlerNode, [fallback])
          if (
            (errorHandler.length === 1 || context !== errorHandlerContext) &&
            errorHandlerNode.c
          ) {
            // render error boundary immediately
            apply(errorHandlerNode, errorHandlerNode.c as Container, false)
            return
          }
        }
        throw cancelBuild
      }
    }

    throw e
  } finally {
    if (foundErrorHandler) {
      context[5]!.pop()
    }
  }
  logger.debug(`<<< Exiting build(context=<${typeof context}>,node=<${typeof node}>,children=<${typeof children}>)`, { "event.action": "build" });
}

export const buildNode = (node: Child): Node | undefined => {
  logger.debug(`>>> Entering buildNode(node=<${typeof node}>)`, { "event.action": "buildNode" });
  if (node === undefined || node === null || typeof node === 'boolean') {
    return undefined
  } else if (typeof node === 'string' || typeof node === 'number') {
    return { t: node.toString(), d: true } as NodeString
  } else {
    if ('vR' in node) {
      node = {
        tag: (node as NodeObject).tag,
        props: (node as NodeObject).props,
        key: (node as NodeObject).key,
        f: (node as NodeObject).f,
        type: (node as NodeObject).tag,
        ref: (node as NodeObject).props.ref,
        o: (node as NodeObject).o || node,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any
    }
    if (typeof (node as JSXNode).tag === 'function') {
      ;(node as NodeObject)[DOM_STASH] = [0, []]
    } else {
      const ns = nameSpaceMap[(node as JSXNode).tag as string]
      if (ns) {
        nameSpaceContext ||= createContext('')
        ;(node as JSXNode).props.children = [
          {
            tag: nameSpaceContext,
            props: {
              value: ((node as NodeObject).n = `http://www.w3.org/${ns}`),
              children: (node as JSXNode).props.children,
            },
          },
        ]
      }
    }
    logger.debug(`<<< Exiting buildNode(node=<${typeof node}>)`, { "event.action": "buildNode" });
    return node as NodeObject
  }
}

const replaceContainer = (node: NodeObject, from: DocumentFragment, to: Container): void => {
  logger.debug(`>>> Entering replaceContainer(node=<${typeof node}>,from=<${typeof from}>,to=<${typeof to}>)`, { "event.action": "replaceContainer" });
  if (node.c === from) {
    node.c = to
    node.vC.forEach((child) => replaceContainer(child as NodeObject, from, to))
  }
  logger.debug(`<<< Exiting replaceContainer(node=<${typeof node}>,from=<${typeof from}>,to=<${typeof to}>)`, { "event.action": "replaceContainer" });
}

const updateSync = (context: Context, node: NodeObject): void => {
  logger.debug(`>>> Entering updateSync(context=<${typeof context}>,node=<${typeof node}>)`, { "event.action": "updateSync" });
  node[DOM_STASH][2]?.forEach(([c, v]) => {
    c.values.push(v)
  })
  try {
    build(context, node, undefined)
  } catch {
    logger.error(`Exception in updateSync(context=<${typeof context}>,node=<${typeof node}>): (no error binding)`, { "event.action": "updateSync", "event.category": "process" });
    return
  }
  if (node.a) {
    delete node.a
    return
  }
  node[DOM_STASH][2]?.forEach(([c]) => {
    c.values.pop()
  })
  if (context[0] !== 1 || !context[1]) {
    apply(node, node.c as Container, false)
  }
  logger.debug(`<<< Exiting updateSync(context=<${typeof context}>,node=<${typeof node}>)`, { "event.action": "updateSync" });
}

type UpdateMapResolve = (node: NodeObject | undefined) => void
const updateMap: WeakMap<NodeObject, [UpdateMapResolve, Function]> = new WeakMap<
  NodeObject,
  [UpdateMapResolve, Function]
>()
const currentUpdateSets: Set<NodeObject>[] = []
export const update = async (
  context: Context,
  node: NodeObject
): Promise<NodeObject | undefined> => {
  logger.debug(`>>> Entering update(context=<${typeof context}>,node=<${typeof node}>)`, { "event.action": "update" });
  context[5] ||= []

  const existing = updateMap.get(node)
  if (existing) {
    logger.debug(`update(context=<${typeof context}>,node=<${typeof node}>): existing → <${typeof existing}>`, { "event.action": "update" });
    // execute only the last update() call, so the previous update will be canceled.
    existing[0](undefined)
  }

  let resolve: UpdateMapResolve | undefined
  const promise = new Promise<NodeObject | undefined>((r) => (resolve = r))
  updateMap.set(node, [
    resolve as UpdateMapResolve,
    () => {
      logger.debug(`update(context=<${typeof context}>,node=<${typeof node}>): promise → <${typeof promise}>`, { "event.action": "update" });
      if (context[2]) {
        context[2](context, node, (context) => {
          updateSync(context, node)
        }).then(() => (resolve as UpdateMapResolve)(node))
      } else {
        updateSync(context, node)
        ;(resolve as UpdateMapResolve)(node)
      }
    },
  ])

  if (currentUpdateSets.length) {
    ;(currentUpdateSets.at(-1) as Set<NodeObject>).add(node)
  } else {
    await Promise.resolve()

    const latest = updateMap.get(node)
    if (latest) {
      logger.debug(`update(context=<${typeof context}>,node=<${typeof node}>): latest → <${typeof latest}>`, { "event.action": "update" });
      updateMap.delete(node)
      latest[1]()
    }
  }

  logger.debug(`<<< Exiting update(context=<${typeof context}>,node=<${typeof node}>)`, { "event.action": "update" });
  return promise
}

export const renderNode = (node: NodeObject, container: Container): void => {
  logger.debug(`>>> Entering renderNode(node=<${typeof node}>,container=<${typeof container}>)`, { "event.action": "renderNode" });
  const context: Context = []
  ;(context as Context)[5] = [] // error handler stack
  ;(context as Context)[4] = true // start top level render
  build(context, node, undefined)
  ;(context as Context)[4] = false // finish top level render

  const fragment = document.createDocumentFragment()
  apply(node, fragment, true)
  replaceContainer(node, fragment, container)
  container.replaceChildren(fragment)
  logger.debug(`renderNode(node=<${typeof node}>,container=<${typeof container}>): fragment → <${typeof fragment}>`, { "event.action": "renderNode" });
  logger.debug(`<<< Exiting renderNode(node=<${typeof node}>,container=<${typeof container}>)`, { "event.action": "renderNode" });
}

export const render = (jsxNode: Child, container: Container): void => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  renderNode(buildNode({ tag: '', props: { children: jsxNode } } as any) as NodeObject, container)
}

export const flushSync = (callback: () => void): void => {
  logger.debug(`>>> Entering flushSync(callback=<${typeof callback}>)`, { "event.action": "flushSync" });
  const set = new Set<NodeObject>()
  currentUpdateSets.push(set)
  callback()
  set.forEach((node) => {
    logger.debug(`flushSync(callback=<${typeof callback}>): set → <${typeof set}>`, { "event.action": "flushSync" });
    const latest = updateMap.get(node)
    if (latest) {
      updateMap.delete(node)
      latest[1]()
    }
  })
  currentUpdateSets.pop()
  logger.debug(`<<< Exiting flushSync(callback=<${typeof callback}>)`, { "event.action": "flushSync" });
}

export const createPortal = (children: Child, container: HTMLElement, key?: string): Child =>
  ({
    tag: HONO_PORTAL_ELEMENT,
    props: {
      children,
    },
    key,
    e: container,
    p: 1,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }) as any
