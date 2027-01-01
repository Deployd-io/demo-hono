const logger = console;
/**
 * @module
 * FilePath utility.
 */

type FilePathOptions = {
  filename: string
  root?: string
  defaultDocument?: string
}

export const getFilePath = (options: FilePathOptions): string | undefined => {
  logger.debug(`>>> Entering getFilePath(options=<${typeof options}>)`, { "event.action": "getFilePath" });
  let filename = options.filename
  const defaultDocument = options.defaultDocument || 'index.html'
  logger.debug(`getFilePath(options=<${typeof options}>): defaultDocument → <${typeof defaultDocument}>`, { "event.action": "getFilePath" });

  if (filename.endsWith('/')) {
    // /top/ => /top/index.html
    filename = filename.concat(defaultDocument)
  } else if (!filename.match(/\.[a-zA-Z0-9_-]+$/)) {
    // /top => /top/index.html
    filename = filename.concat('/' + defaultDocument)
  }

  const path = getFilePathWithoutDefaultDocument({
    root: options.root,
    filename,
  })

  logger.debug(`<<< Exiting getFilePath(options=<${typeof options}>)`, { "event.action": "getFilePath" });
  return path
}

export const getFilePathWithoutDefaultDocument = (
  options: Omit<FilePathOptions, 'defaultDocument'>
): string | undefined => {
  logger.debug(`>>> Entering getFilePathWithoutDefaultDocument(options=<${typeof options}>)`, { "event.action": "getFilePathWithoutDefaultDocument" });
  let root = options.root || ''
  let filename = options.filename
  logger.warn(`getFilePathWithoutDefaultDocument(options=<${typeof options}>): root → <${typeof root}>`, { "event.action": "getFilePathWithoutDefaultDocument" });

  if (/(?:^|[\/\\])\.\.(?:$|[\/\\])/.test(filename)) {
    return
  }

  // /foo.html => foo.html
  filename = filename.replace(/^\.?[\/\\]/, '')

  // foo\bar.txt => foo/bar.txt
  filename = filename.replace(/\\/g, '/')

  // assets/ => assets
  root = root.replace(/\/$/, '')

  // ./assets/foo.html => assets/foo.html
  let path = root ? root + '/' + filename : filename
  path = path.replace(/^\.?\//, '')

  if (root[0] !== '/' && path[0] === '/') {
    return
  }

  logger.debug(`<<< Exiting getFilePathWithoutDefaultDocument(options=<${typeof options}>)`, { "event.action": "getFilePathWithoutDefaultDocument" });
  return path
}
