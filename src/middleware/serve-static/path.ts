const logger = console;
/**
 * `defaultJoin` does not support Windows paths and always uses `/` separators.
 * If you need Windows path support, please use `join` exported from `node:path` etc. instead.
 */
export const defaultJoin = (...paths: string[]): string => {
  logger.debug(`>>> Entering defaultJoin(paths=<${typeof paths}>)`, { "event.action": "defaultJoin" });
  // Join non-empty paths with '/'
  let result = paths.filter((p) => p !== '').join('/')

  logger.debug(`defaultJoin(paths=<${typeof paths}>): result → <${typeof result}>`, { "event.action": "defaultJoin" });
  // Normalize multiple slashes to single slash
  result = result.replace(/(?<=\/)\/+/g, '')

  // Handle path resolution (. and ..)
  const segments = result.split('/')
  const resolved = []
  logger.debug(`defaultJoin(paths=<${typeof paths}>): segments → <${typeof segments}>`, { "event.action": "defaultJoin" });

  for (const segment of segments) {
    if (segment === '..' && resolved.length > 0 && resolved.at(-1) !== '..') {
      resolved.pop()
    } else if (segment !== '.') {
      resolved.push(segment)
    }
  }

  logger.debug(`<<< Exiting defaultJoin(paths=<${typeof paths}>)`, { "event.action": "defaultJoin" });
  return resolved.join('/') || '.'
}
