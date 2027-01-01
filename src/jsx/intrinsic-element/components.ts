import { raw } from '../../helper/html'
import type { HtmlEscapedCallback, HtmlEscapedString } from '../../utils/html'
import { JSXNode, getNameSpaceContext } from '../base'
import type { Child, Props } from '../base'
import { toArray } from '../children'
import { PERMALINK } from '../constants'
import { useContext } from '../context'
import type { IntrinsicElements } from '../intrinsic-elements'
import type { FC, PropsWithChildren } from '../types'
import {
  dataPrecedenceAttr,
  deDupeKeyMap,
  isStylesheetLinkWithPrecedence,
  shouldDeDupeByKey,
} from './common'
const logger = console;

const metaTagMap: WeakMap<
  object,
  Record<string, [string, Props, string | undefined][]>
> = new WeakMap()
const insertIntoHead: (
  tagName: string,
  tag: string,
  props: Props,
  precedence: string | undefined
) => HtmlEscapedCallback =
  (tagName, tag, props, precedence) =>
  ({ buffer, context }): undefined => {
    if (!buffer) {
      return
    }
    const map = metaTagMap.get(context) || {}
    metaTagMap.set(context, map)
    const tags = (map[tagName] ||= [])

    let duped = false
    const deDupeKeys = deDupeKeyMap[tagName]
    const deDupeByKey = shouldDeDupeByKey(tagName, precedence !== undefined)
    if (deDupeByKey) {
      LOOP: for (const [, tagProps] of tags) {
        if (
          tagName === 'link' &&
          !(tagProps.rel === 'stylesheet' && tagProps[dataPrecedenceAttr] !== undefined)
        ) {
          continue
        }
        for (const key of deDupeKeys) {
          if ((tagProps?.[key] ?? null) === props?.[key]) {
            duped = true
            break LOOP
          }
        }
      }
    }

    if (duped) {
      buffer[0] = buffer[0].replaceAll(tag, '')
    } else if (deDupeByKey || tagName === 'link') {
      tags.push([tag, props, precedence])
    } else {
      tags.unshift([tag, props, precedence])
    }

    if (buffer[0].indexOf('</head>') !== -1) {
      let insertTags
      if (tagName === 'link' || precedence !== undefined) {
        const precedences: string[] = []
        insertTags = tags
          .map(([tag, , tagPrecedence], index) => {
            if (tagPrecedence === undefined) {
              return [tag, Number.MAX_SAFE_INTEGER, index] as [string, number, number]
            }
            let order = precedences.indexOf(tagPrecedence as string)
            if (order === -1) {
              precedences.push(tagPrecedence as string)
              order = precedences.length - 1
            }
            return [tag, order, index] as [string, number, number]
          })
          .sort((a, b) => a[1] - b[1] || a[2] - b[2])
          .map(([tag]) => tag)
      } else {
        insertTags = tags.map(([tag]) => tag)
      }

      insertTags.forEach((tag) => {
        buffer[0] = buffer[0].replaceAll(tag, '')
      })
      buffer[0] = buffer[0].replace(/(?=<\/head>)/, insertTags.join(''))
    }
  }

const returnWithoutSpecialBehavior = (tag: string, children: Child, props: Props) =>
  raw(new JSXNode(tag, props, toArray(children ?? [])).toString())

const documentMetadataTag = (tag: string, children: Child, props: Props, sort: boolean) => {
  logger.debug(`>>> Entering documentMetadataTag(tag=<${typeof tag}>,children=<${typeof children}>,props=<${typeof props}>,sort=${sort})`, { "event.action": "documentMetadataTag", "logrite.sort": sort });
  if ('itemProp' in props) {
    return returnWithoutSpecialBehavior(tag, children, props)
  }

  let { precedence, blocking, ...restProps } = props
  precedence = sort ? (precedence ?? '') : undefined
  if (sort) {
    restProps[dataPrecedenceAttr] = precedence
  }

  const string = new JSXNode(tag, restProps, toArray(children || [])).toString()

  logger.debug(`documentMetadataTag(tag=<${typeof tag}>,children=<${typeof children}>,props=<${typeof props}>,sort=${sort}): string → <${typeof string}>`, { "event.action": "documentMetadataTag", "logrite.sort": sort });
  if (string instanceof Promise) {
    return string.then((resString) =>
      raw(resString, [
        ...((resString as HtmlEscapedString).callbacks || []),
        insertIntoHead(tag, resString, restProps, precedence),
      ])
    )
  } else {
    logger.debug(`<<< Exiting documentMetadataTag(tag=<${typeof tag}>,children=<${typeof children}>,props=<${typeof props}>,sort=${sort})`, { "event.action": "documentMetadataTag", "logrite.sort": sort });
    return raw(string, [insertIntoHead(tag, string, restProps, precedence)])
  }
}

export const title: FC<PropsWithChildren> = ({ children, ...props }) => {
  logger.debug('>>> Entering title()', { "event.action": "title" });
  const nameSpaceContext = getNameSpaceContext()
  if (nameSpaceContext) {
    logger.debug(`title(): nameSpaceContext → <${typeof nameSpaceContext}>`, { "event.action": "title" });
    const context = useContext(nameSpaceContext)
    if (context === 'svg' || context === 'head') {
      return new JSXNode(
        'title',
        props,
        toArray(children ?? []) as Child[]
      ) as unknown as HtmlEscapedString
    }
  }

  logger.debug('<<< Exiting title()', { "event.action": "title" });
  return documentMetadataTag('title', children, props, false)
}
export const script: FC<PropsWithChildren<IntrinsicElements['script']>> = ({
  children,
  ...props
}) => {
  logger.debug('>>> Entering script()', { "event.action": "script" });
  const nameSpaceContext = getNameSpaceContext()
  if (
    ['src', 'async'].some((k) => !props[k]) ||
    (nameSpaceContext && useContext(nameSpaceContext) === 'head')
  ) {
    logger.debug(`script(): nameSpaceContext → <${typeof nameSpaceContext}>`, { "event.action": "script" });
    return returnWithoutSpecialBehavior('script', children, props)
  }

  logger.debug('<<< Exiting script()', { "event.action": "script" });
  return documentMetadataTag('script', children, props, false)
}

export const style: FC<PropsWithChildren<IntrinsicElements['style']>> = ({
  children,
  ...props
}) => {
  logger.debug('>>> Entering style()', { "event.action": "style" });
  if (!['href', 'precedence'].every((k) => k in props)) {
    return returnWithoutSpecialBehavior('style', children, props)
  }
  props['data-href'] = props.href
  delete props.href
  logger.debug('<<< Exiting style()', { "event.action": "style" });
  return documentMetadataTag('style', children, props, true)
}
export const link: FC<PropsWithChildren<IntrinsicElements['link']>> = ({ children, ...props }) => {
  logger.debug('>>> Entering link()', { "event.action": "link" });
  if (
    ['onLoad', 'onError'].some((k) => k in props) ||
    (props.rel === 'stylesheet' && (!('precedence' in props) || 'disabled' in props))
  ) {
    return returnWithoutSpecialBehavior('link', children, props)
  }
  logger.debug('<<< Exiting link()', { "event.action": "link" });
  return documentMetadataTag('link', children, props, isStylesheetLinkWithPrecedence(props))
}
export const meta: FC<PropsWithChildren> = ({ children, ...props }) => {
  logger.debug('>>> Entering meta()', { "event.action": "meta" });
  const nameSpaceContext = getNameSpaceContext()
  if (nameSpaceContext && useContext(nameSpaceContext) === 'head') {
    return returnWithoutSpecialBehavior('meta', children, props)
  }
  return documentMetadataTag('meta', children, props, false)
}

const newJSXNode = (tag: string, { children, ...props }: PropsWithChildren<unknown>) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  new JSXNode(tag, props, toArray(children ?? []) as Child[]) as any
export const form: FC<
  PropsWithChildren<{
    action?: Function | string
    method?: 'get' | 'post'
  }>
> = (props) => {
  if (typeof props.action === 'function') {
    props.action = PERMALINK in props.action ? (props.action[PERMALINK] as string) : undefined
  }
  return newJSXNode('form', props)
}

const formActionableElement = (
  tag: string,
  props: PropsWithChildren<{
    formAction?: Function | string
  }>
) => {
  logger.debug(`>>> Entering formActionableElement(tag=<${typeof tag}>,props=<${typeof props}>)`, { "event.action": "formActionableElement" });
  if (typeof props.formAction === 'function') {
    props.formAction =
      PERMALINK in props.formAction ? (props.formAction[PERMALINK] as string) : undefined
  }
  logger.debug(`<<< Exiting formActionableElement(tag=<${typeof tag}>,props=<${typeof props}>)`, { "event.action": "formActionableElement" });
  return newJSXNode(tag, props)
}

export const input: (props: PropsWithChildren) => unknown = (props) =>
  formActionableElement('input', props)
export const button: (props: PropsWithChildren) => unknown = (props) =>
  formActionableElement('button', props)
