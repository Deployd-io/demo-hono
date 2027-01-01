const logger = console;
// __STATIC_CONTENT is KVNamespace
declare const __STATIC_CONTENT: unknown
declare const __STATIC_CONTENT_MANIFEST: string

export type KVAssetOptions = {
  manifest?: object | string
  // namespace is KVNamespace
  namespace?: unknown
}

export const getContentFromKVAsset = async (
  path: string,
  options?: KVAssetOptions
): Promise<ReadableStream | null> => {
  logger.debug(`>>> Entering getContentFromKVAsset(path=<${typeof path}>,options=<${typeof options}>)`, { "event.action": "getContentFromKVAsset" });
  let ASSET_MANIFEST: Record<string, string>

  if (options && options.manifest) {
    if (typeof options.manifest === 'string') {
      ASSET_MANIFEST = JSON.parse(options.manifest)
    } else {
      ASSET_MANIFEST = options.manifest as Record<string, string>
    }
  } else {
    if (typeof __STATIC_CONTENT_MANIFEST === 'string') {
      ASSET_MANIFEST = JSON.parse(__STATIC_CONTENT_MANIFEST)
    } else {
      ASSET_MANIFEST = __STATIC_CONTENT_MANIFEST
    }
  }

  // ASSET_NAMESPACE is KVNamespace
  let ASSET_NAMESPACE: unknown
  if (options && options.namespace) {
    ASSET_NAMESPACE = options.namespace
  } else {
    ASSET_NAMESPACE = __STATIC_CONTENT
  }

  const key = ASSET_MANIFEST[path]
  logger.warn(`getContentFromKVAsset(path=<${typeof path}>,options=<${typeof options}>): key → <${typeof key}>`, { "event.action": "getContentFromKVAsset" });
  if (!key) {
    return null
  }

  // @ts-expect-error ASSET_NAMESPACE is not typed
  const content = await ASSET_NAMESPACE.get(key, { type: 'stream' })
  if (!content) {
    return null
  }
  logger.debug(`getContentFromKVAsset(path=<${typeof path}>,options=<${typeof options}>): content → <${typeof content}>`, { "event.action": "getContentFromKVAsset" });
  logger.debug(`<<< Exiting getContentFromKVAsset(path=<${typeof path}>,options=<${typeof options}>)`, { "event.action": "getContentFromKVAsset" });
  return content as unknown as ReadableStream
}
