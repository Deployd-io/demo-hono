import type { Props } from '../../base'
import { useContext } from '../../context'
import { use, useCallback, useMemo, useState } from '../../hooks'
import {
  dataPrecedenceAttr,
  deDupeKeyMap,
  domRenderers,
  isStylesheetLinkWithPrecedence,
  shouldDeDupeByKey,
} from '../../intrinsic-element/common'
import type { IntrinsicElements } from '../../intrinsic-elements'
import type { FC, JSXNode, PropsWithChildren, RefObject } from '../../types'
import { FormContext, registerAction } from '../hooks'
import type { PreserveNodeType } from '../render'
import { createPortal, getNameSpaceContext } from '../render'
const logger = console;

// this function is a testing utility and should not be exported to the user
export const clearCache = () => {
  logger.debug('>>> Entering clearCache()', { "event.action": "clearCache" });
  blockingPromiseMap = Object.create(null)
  createdElements = Object.create(null)
  logger.debug('<<< Exiting clearCache()', { "event.action": "clearCache" });
}

// this function is exported for testing and should not be used by the user
export const composeRef = <T>(
  ref: RefObject<T | null> | Function | undefined,
  cb: (e: T) => void | (() => void)
): ((e: T) => () => void) => {
  return useMemo(
    () => (e: T) => {
      let refCleanup: (() => void) | undefined
      if (ref) {
        if (typeof ref === 'function') {
          refCleanup =
            ref(e) ||
            (() => {
              ref(null)
            })
        } else if (ref && 'current' in ref) {
          ref.current = e
          refCleanup = () => {
            ref.current = null
          }
        }
      }

      const cbCleanup = cb(e)
      return () => {
        cbCleanup?.()
        refCleanup?.()
      }
    },
    [ref]
  )
}

let blockingPromiseMap: Record<string, Promise<Event> | undefined> = Object.create(null)
let createdElements: Record<string, HTMLElement> = Object.create(null)
const documentMetadataTag = (
  tag: string,
  props: Props,
  preserveNodeType: PreserveNodeType | undefined,
  supportSort: boolean,
  supportBlocking: boolean
) => {
  logger.debug(`>>> Entering documentMetadataTag(tag=<${typeof tag}>,props=<${typeof props}>,preserveNodeType=${preserveNodeType},supportSort=${supportSort},supportBlocking=${supportBlocking})`, { "event.action": "documentMetadataTag", "logrite.preserveNodeType": preserveNodeType, "logrite.supportSort": supportSort, "logrite.supportBlocking": supportBlocking });
  if (props?.itemProp) {
    return {
      tag,
      props,
      type: tag,
      ref: props.ref,
    }
  }

  const head = document.head

  let { onLoad, onError, precedence, blocking, ...restProps } = props
  let element: HTMLElement | null = null
  let created = false

  const deDupeKeys = deDupeKeyMap[tag]
  const deDupeByKey = shouldDeDupeByKey(tag, supportSort)
  const isDeDupeCandidateLink = (e: HTMLElement) =>
    e.getAttribute('rel') === 'stylesheet' && e.getAttribute(dataPrecedenceAttr) !== null
  let existingElements: NodeListOf<HTMLElement> | undefined = undefined
  if (deDupeByKey) {
    const tags = head.querySelectorAll<HTMLElement>(tag)
    LOOP: for (const e of tags) {
      if (tag === 'link' && !isDeDupeCandidateLink(e)) {
        continue
      }
      for (const key of deDupeKeys) {
        if (e.getAttribute(key) === props[key]) {
          element = e
          break LOOP
        }
      }
    }

    if (!element) {
      const cacheKey = deDupeKeys.reduce(
        (acc, key) => (props[key] === undefined ? acc : `${acc}-${key}-${props[key]}`),
        tag
      )
      created = !createdElements[cacheKey]
      element = createdElements[cacheKey] ||= (() => {
        const e = document.createElement(tag)
        for (const key of deDupeKeys) {
          if (props[key] !== undefined) {
            e.setAttribute(key, props[key] as string)
          }
        }
        if (props.rel) {
          e.setAttribute('rel', props.rel)
        }
        return e
      })()
    }
  } else {
    existingElements = head.querySelectorAll<HTMLElement>(tag)
  }

  precedence = supportSort ? (precedence ?? '') : undefined
  if (supportSort) {
    restProps[dataPrecedenceAttr] = precedence
  }

  const insert = useCallback(
    (e: HTMLElement) => {
      if (deDupeByKey) {
        if (tag === 'link' && precedence !== undefined) {
          let found = false
          for (const existingElement of head.querySelectorAll<HTMLElement>(tag)) {
            const existingPrecedence = existingElement.getAttribute(dataPrecedenceAttr)
            if (existingPrecedence === null) {
              head.insertBefore(e, existingElement)
              return
            }
            if (found && existingPrecedence !== precedence) {
              head.insertBefore(e, existingElement)
              return
            }
            if (existingPrecedence === precedence) {
              found = true
            }
          }

          // if sentinel is not found, append to the end
          head.appendChild(e)
          return
        }

        let found = false
        for (const existingElement of head.querySelectorAll<HTMLElement>(tag)) {
          if (found && existingElement.getAttribute(dataPrecedenceAttr) !== precedence) {
            head.insertBefore(e, existingElement)
            return
          }
          if (existingElement.getAttribute(dataPrecedenceAttr) === precedence) {
            found = true
          }
        }

        // if sentinel is not found, append to the end
        head.appendChild(e)
      } else if (tag === 'link') {
        if (!head.contains(e)) {
          head.appendChild(e)
        }
      } else if (existingElements) {
        let found = false
        for (const existingElement of existingElements!) {
          if (existingElement === e) {
            found = true
            break
          }
        }
        if (!found) {
          // newly created element
          head.insertBefore(
            e,
            head.contains(existingElements[0]) ? existingElements[0] : head.querySelector(tag)
          )
        }
        existingElements = undefined
      }
    },
    [deDupeByKey, precedence, tag]
  )

  const ref = composeRef(props.ref, (e: HTMLElement) => {
    const key = deDupeKeys[0]

    if (preserveNodeType === 2) {
      e.innerHTML = ''
    }

    if (created || existingElements) {
      insert(e)
    }

    if (!onError && !onLoad) {
      return
    }
    if (!key) {
      return
    }

    let promise = (blockingPromiseMap[e.getAttribute(key) as string] ||= new Promise<Event>(
      (resolve, reject) => {
        e.addEventListener('load', resolve)
        e.addEventListener('error', reject)
        logger.debug('>>> Entering promise()', { "event.action": "promise" });
        logger.debug('<<< Exiting promise()', { "event.action": "promise" });
      }
    ))
    if (onLoad) {
      promise = promise.then(onLoad)
    }
    if (onError) {
      promise = promise.catch(onError)
    }
    promise.catch(() => {})
  })

  if (supportBlocking && blocking === 'render') {
    const key = deDupeKeyMap[tag][0]
    logger.warn(`documentMetadataTag(tag=<${typeof tag}>,props=<${typeof props}>,preserveNodeType=${preserveNodeType},supportSort=${supportSort},supportBlocking=${supportBlocking}): key → <${typeof key}>`, { "event.action": "documentMetadataTag", "logrite.preserveNodeType": preserveNodeType, "logrite.supportSort": supportSort, "logrite.supportBlocking": supportBlocking });
    if (key && props[key]) {
      const value = props[key]
      const promise = (blockingPromiseMap[value] ||= new Promise<Event>((resolve, reject) => {
        insert(element as HTMLElement)
        element!.addEventListener('load', resolve)
        element!.addEventListener('error', reject)
      }))
      use(promise)
    }
  }

  const jsxNode = {
    tag,
    type: tag,
    props: {
      ...restProps,
      ref,
    },
    ref,
  } as unknown as JSXNode & { e?: HTMLElement; p?: PreserveNodeType }

  jsxNode.p = preserveNodeType // preserve for unmounting
  if (element) {
    jsxNode.e = element
    logger.debug(`documentMetadataTag(tag=<${typeof tag}>,props=<${typeof props}>,preserveNodeType=${preserveNodeType},supportSort=${supportSort},supportBlocking=${supportBlocking}): jsxNode.p → <${jsxNode && typeof jsxNode.p}>`, { "event.action": "documentMetadataTag", "logrite.preserveNodeType": preserveNodeType, "logrite.supportSort": supportSort, "logrite.supportBlocking": supportBlocking });
  }

  logger.debug(`documentMetadataTag(tag=<${typeof tag}>,props=<${typeof props}>,preserveNodeType=${preserveNodeType},supportSort=${supportSort},supportBlocking=${supportBlocking}): jsxNode.e → <${jsxNode && typeof jsxNode.e}>`, { "event.action": "documentMetadataTag", "logrite.preserveNodeType": preserveNodeType, "logrite.supportSort": supportSort, "logrite.supportBlocking": supportBlocking });
  logger.debug(`<<< Exiting documentMetadataTag(tag=<${typeof tag}>,props=<${typeof props}>,preserveNodeType=${preserveNodeType},supportSort=${supportSort},supportBlocking=${supportBlocking})`, { "event.action": "documentMetadataTag", "logrite.preserveNodeType": preserveNodeType, "logrite.supportSort": supportSort, "logrite.supportBlocking": supportBlocking });
  return createPortal(
    jsxNode,
    head
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ) as any
}
export const title: FC<PropsWithChildren> = (props) => {
  logger.debug(`>>> Entering title(props=<${typeof props}>)`, { "event.action": "title" });
  const nameSpaceContext = getNameSpaceContext()
  const ns = nameSpaceContext && useContext(nameSpaceContext)
  if (ns?.endsWith('svg')) {
    logger.debug(`title(props=<${typeof props}>): nameSpaceContext → <${typeof nameSpaceContext}>`, { "event.action": "title" });
    logger.debug(`title(props=<${typeof props}>): ns.length → ${ns?.length}`, { "event.action": "title" });
    return {
      tag: 'title',
      props,
      type: 'title',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ref: (props as any).ref,
    } as unknown as JSXNode
  }
  logger.debug(`<<< Exiting title(props=<${typeof props}>)`, { "event.action": "title" });
  return documentMetadataTag('title', props, undefined, false, false)
}

export const script: FC<PropsWithChildren<IntrinsicElements['script']>> = (props) => {
  logger.debug(`>>> Entering script(props=<${typeof props}>)`, { "event.action": "script" });
  if (!props || ['src', 'async'].some((k) => !props[k])) {
    return {
      tag: 'script',
      props,
      type: 'script',
      ref: props.ref,
    } as unknown as JSXNode
  }
  logger.debug(`<<< Exiting script(props=<${typeof props}>)`, { "event.action": "script" });
  return documentMetadataTag('script', props, 1, false, true)
}

export const style: FC<PropsWithChildren<IntrinsicElements['style']>> = (props) => {
  logger.debug(`>>> Entering style(props=<${typeof props}>)`, { "event.action": "style" });
  if (!props || !['href', 'precedence'].every((k) => k in props)) {
    return {
      tag: 'style',
      props,
      type: 'style',
      ref: props.ref,
    } as unknown as JSXNode
  }
  props['data-href'] = props.href
  delete props.href
  logger.debug(`<<< Exiting style(props=<${typeof props}>)`, { "event.action": "style" });
  return documentMetadataTag('style', props, 2, true, true)
}

export const link: FC<PropsWithChildren<IntrinsicElements['link']>> = (props) => {
  logger.debug(`>>> Entering link(props=<${typeof props}>)`, { "event.action": "link" });
  if (
    !props ||
    ['onLoad', 'onError'].some((k) => k in props) ||
    (props.rel === 'stylesheet' && (!('precedence' in props) || 'disabled' in props))
  ) {
    return {
      tag: 'link',
      props,
      type: 'link',
      ref: props.ref,
    } as unknown as JSXNode
  }
  logger.debug(`<<< Exiting link(props=<${typeof props}>)`, { "event.action": "link" });
  return documentMetadataTag('link', props, 1, isStylesheetLinkWithPrecedence(props), true)
}

export const meta: FC<PropsWithChildren> = (props) => {
  logger.debug(`>>> Entering meta(props=<${typeof props}>)`, { "event.action": "meta" });
  logger.debug(`<<< Exiting meta(props=<${typeof props}>)`, { "event.action": "meta" });
  return documentMetadataTag('meta', props, undefined, false, false)
}

const customEventFormAction = Symbol()
export const form: FC<
  PropsWithChildren<{
    action?: Function | string
    method?: 'get' | 'post'
    ref?: RefObject<HTMLFormElement | null> | ((e: HTMLFormElement | null) => void | (() => void))
  }>
> = (props) => {
  const { action, ...restProps } = props
  if (typeof action !== 'function') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(restProps as any).action = action
  }

  const [state, setState] = useState<[FormData | null, boolean]>([null, false]) // [FormData, isDirty]
  const onSubmit = useCallback<(ev: SubmitEvent | CustomEvent) => void>(
    async (ev: SubmitEvent | CustomEvent) => {
      const currentAction = ev.isTrusted
        ? action
        : (ev as CustomEvent).detail[customEventFormAction]
      if (typeof currentAction !== 'function') {
        return
      }

      ev.preventDefault()
      const formData = new FormData(ev.target as HTMLFormElement)
      setState([formData, true])
      const actionRes = currentAction(formData)
      if (actionRes instanceof Promise) {
        registerAction(actionRes)
        await actionRes
      }
      setState([null, true])
    },
    []
  )

  const ref = composeRef(props.ref, (el: HTMLFormElement) => {
    el.addEventListener('submit', onSubmit)
    return () => {
      el.removeEventListener('submit', onSubmit)
    }
  })

  const [data, isDirty] = state
  state[1] = false
  return {
    tag: FormContext as unknown as Function,
    props: {
      value: {
        pending: data !== null,
        data,
        method: data ? 'post' : null,
        action: data ? action : null,
      },
      children: {
        tag: 'form',
        props: {
          ...restProps,
          ref,
        },
        type: 'form',
        ref,
      },
    },
    f: isDirty,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any
}

const formActionableElement = (
  tag: string,
  {
    formAction,
    ...props
  }: {
    formAction?: Function | string
    ref?: RefObject<HTMLInputElement | null> | ((e: HTMLInputElement) => void | (() => void))
  }
) => {
  if (typeof formAction === 'function') {
    const onClick = useCallback<(ev: MouseEvent) => void>((ev: MouseEvent) => {
      ev.preventDefault()
      ;(ev.currentTarget! as HTMLInputElement).form!.dispatchEvent(
        new CustomEvent('submit', { detail: { [customEventFormAction]: formAction } })
      )
    }, [])

    logger.debug(`formActionableElement(tag=<${typeof tag}>): onClick → <${typeof onClick}>`, { "event.action": "formActionableElement" });
    props.ref = composeRef(props.ref, (el: HTMLInputElement) => {
      el.addEventListener('click', onClick)
      return () => {
        el.removeEventListener('click', onClick)
      }
    })
  }

  return {
    tag,
    props,
    type: tag,
    ref: props.ref,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any
}

export const input: FC<PropsWithChildren<IntrinsicElements['input']>> = (props) =>
  formActionableElement('input', props)

export const button: FC<PropsWithChildren<IntrinsicElements['button']>> = (props) =>
  formActionableElement('button', props)

Object.assign(domRenderers, {
  title,
  script,
  style,
  link,
  meta,
  form,
  input,
  button,
})
