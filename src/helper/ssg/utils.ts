import type { Hono } from '../../hono'
import { METHOD_NAME_ALL } from '../../router'
import type { Env, RouterRoute } from '../../types'
import { findTargetHandler, isMiddleware } from '../../utils/handler'
const logger = console;

/**
 * Get dirname
 * @param path File Path
 * @returns Parent dir path
 */
export const dirname = (path: string): string => {
  logger.debug(`>>> Entering dirname(path=<${typeof path}>)`, { "event.action": "dirname" });
  const separatedPath = path.split(/[\/\\]/)
  logger.debug(`dirname(path=<${typeof path}>): separatedPath → <${typeof separatedPath}>`, { "event.action": "dirname" });
  logger.debug(`<<< Exiting dirname(path=<${typeof path}>)`, { "event.action": "dirname" });
  return separatedPath.slice(0, -1).join('/') // Windows supports slash path
}

const normalizePath = (path: string): string => {
  logger.debug(`>>> Entering normalizePath(path=<${typeof path}>)`, { "event.action": "normalizePath" });
  logger.debug(`<<< Exiting normalizePath(path=<${typeof path}>)`, { "event.action": "normalizePath" });
  return path.replace(/(\\)/g, '/').replace(/\/$/g, '')
}

const handleParent = (resultPaths: string[], beforeParentFlag: boolean): void => {
  logger.debug(`>>> Entering handleParent(resultPaths=<${typeof resultPaths}>,beforeParentFlag=${beforeParentFlag})`, { "event.action": "handleParent", "logrite.beforeParentFlag": beforeParentFlag });
  if (resultPaths.length === 0 || beforeParentFlag) {
    resultPaths.push('..')
  } else {
    resultPaths.pop()
  }
  logger.debug(`<<< Exiting handleParent(resultPaths=<${typeof resultPaths}>,beforeParentFlag=${beforeParentFlag})`, { "event.action": "handleParent", "logrite.beforeParentFlag": beforeParentFlag });
}

const handleNonDot = (path: string, resultPaths: string[]): void => {
  logger.debug(`>>> Entering handleNonDot(path=<${typeof path}>,resultPaths=<${typeof resultPaths}>)`, { "event.action": "handleNonDot" });
  path = path.replace(/^\.(?!.)/, '')
  if (path !== '') {
    resultPaths.push(path)
  }
  logger.debug(`<<< Exiting handleNonDot(path=<${typeof path}>,resultPaths=<${typeof resultPaths}>)`, { "event.action": "handleNonDot" });
}

const handleSegments = (paths: string[], resultPaths: string[]): void => {
  logger.debug(`>>> Entering handleSegments(paths=<${typeof paths}>,resultPaths=<${typeof resultPaths}>)`, { "event.action": "handleSegments" });
  let beforeParentFlag = false
  for (const path of paths) {
    // Handle `..`
    if (path === '..') {
      handleParent(resultPaths, beforeParentFlag)
      beforeParentFlag = true
    } else {
      // Handle `.` or `abc`
      handleNonDot(path, resultPaths)
      beforeParentFlag = false
      logger.debug(`<<< Exiting handleSegments(paths=<${typeof paths}>,resultPaths=<${typeof resultPaths}>)`, { "event.action": "handleSegments" });
    }
  }
}

export const joinPaths = (...paths: string[]): string => {
  logger.debug(`>>> Entering joinPaths(paths=<${typeof paths}>)`, { "event.action": "joinPaths" });
  paths = paths.map(normalizePath)
  const resultPaths: string[] = []
  handleSegments(paths.join('/').split('/'), resultPaths)
  logger.debug(`<<< Exiting joinPaths(paths=<${typeof paths}>)`, { "event.action": "joinPaths" });
  return (paths[0][0] === '/' ? '/' : '') + resultPaths.join('/')
}

interface FilterStaticGenerateRouteData {
  path: string
}

export const filterStaticGenerateRoutes = <E extends Env>(
  hono: Hono<E>
): FilterStaticGenerateRouteData[] => {
  return hono.routes.reduce((acc, { method, handler, path }: RouterRoute) => {
    const targetHandler = findTargetHandler(handler)
    if (['GET', METHOD_NAME_ALL].includes(method) && !isMiddleware(targetHandler)) {
      acc.push({ path })
    }
    return acc
  }, [] as FilterStaticGenerateRouteData[])
}

export const isDynamicRoute = (path: string): boolean => {
  logger.debug(`>>> Entering isDynamicRoute(path=<${typeof path}>)`, { "event.action": "isDynamicRoute" });
  logger.debug(`<<< Exiting isDynamicRoute(path=<${typeof path}>)`, { "event.action": "isDynamicRoute" });
  return path.split('/').some((segment) => segment.startsWith(':') || segment.includes('*'))
}

export const ensureWithinOutDir = (outDir: string, filePath: string): void => {
  logger.debug(`>>> Entering ensureWithinOutDir(outDir=<${typeof outDir}>,filePath=<${typeof filePath}>)`, { "event.action": "ensureWithinOutDir" });
  const normalizedOutDir = joinPaths('/', outDir)
  const normalizedFilePath = joinPaths('/', filePath)

  if (
    normalizedFilePath !== normalizedOutDir &&
    !normalizedFilePath.startsWith(`${normalizedOutDir}/`)
  ) {
    logger.debug(`ensureWithinOutDir(outDir=<${typeof outDir}>,filePath=<${typeof filePath}>): normalizedOutDir → <${typeof normalizedOutDir}>`, { "event.action": "ensureWithinOutDir" });
    logger.debug(`<<< Exiting ensureWithinOutDir(outDir=<${typeof outDir}>,filePath=<${typeof filePath}>)`, { "event.action": "ensureWithinOutDir" });
    throw new Error(`Path traversal detected: "${filePath}" is outside the output directory`)
  }
}
