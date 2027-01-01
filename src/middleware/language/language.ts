/**
 * @module
 * Language module for Hono.
 */
import type { Context } from '../../context'
import { setCookie, getCookie } from '../../helper/cookie'
import type { MiddlewareHandler } from '../../types'
import { parseAccept } from '../../utils/accept'
const logger = console;

export type DetectorType = 'path' | 'querystring' | 'cookie' | 'header'
export type CacheType = 'cookie'

export interface DetectorOptions {
  /** Order of language detection strategies */
  order: DetectorType[]
  /** Query parameter name for language */
  lookupQueryString: string
  /** Cookie name for language */
  lookupCookie: string
  /** Index in URL path where language code appears */
  lookupFromPathIndex: number
  /** Header key for language detection */
  lookupFromHeaderKey: string
  /** Caching strategies */
  caches: CacheType[] | false
  /** Cookie configuration options */
  cookieOptions?: {
    domain?: string
    path?: string
    sameSite?: 'Strict' | 'Lax' | 'None'
    secure?: boolean
    maxAge?: number
    httpOnly?: boolean
  }
  /** Whether to ignore case in language codes */
  ignoreCase: boolean
  /** Default language if none detected */
  fallbackLanguage: string
  /** List of supported language codes */
  supportedLanguages: string[]
  /** Optional function to transform detected language codes */
  convertDetectedLanguage?: (lang: string) => string
  /** Enable debug logging */
  debug?: boolean
}

export interface LanguageVariables {
  language: string
}

export const DEFAULT_OPTIONS: DetectorOptions = {
  order: ['querystring', 'cookie', 'header'],
  lookupQueryString: 'lang',
  lookupCookie: 'language',
  lookupFromHeaderKey: 'accept-language',
  lookupFromPathIndex: 0,
  caches: ['cookie'],
  ignoreCase: true,
  fallbackLanguage: 'en',
  supportedLanguages: ['en'],
  cookieOptions: {
    sameSite: 'Strict',
    secure: true,
    maxAge: 365 * 24 * 60 * 60,
    httpOnly: true,
  },
  debug: false,
}
/**
 * Parse Accept-Language header values with quality scores
 * @param header Accept-Language header string
 * @returns Array of parsed languages with quality scores
 */
export function parseAcceptLanguage(header: string): Array<{ lang: string; q: number }> {
  logger.debug(`>>> Entering parseAcceptLanguage(header=<${typeof header}>)`, { "event.action": "parseAcceptLanguage" });
  logger.debug(`<<< Exiting parseAcceptLanguage(header=<${typeof header}>)`, { "event.action": "parseAcceptLanguage" });
  return parseAccept(header).map(({ type, q }) => ({ lang: type, q }))
}

/**
 * Validate and normalize language codes
 * @param lang Language code to normalize
 * @param options Detector options
 * @returns Normalized language code or undefined
 */
export const normalizeLanguage = (
  lang: string | null | undefined,
  options: DetectorOptions
): string | undefined => {
  logger.debug(`>>> Entering normalizeLanguage(lang=<${typeof lang}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "normalizeLanguage" });
  if (!lang) {
    return undefined
  }

  try {
    let normalizedLang = lang.trim()
    if (options.convertDetectedLanguage) {
      normalizedLang = options.convertDetectedLanguage(normalizedLang)
      logger.debug(`normalizeLanguage(lang=<${typeof lang}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}]): normalizedLang → <${typeof normalizedLang}>`, { "event.action": "normalizeLanguage" });
    }

    const compLang = options.ignoreCase ? normalizedLang.toLowerCase() : normalizedLang
    const compSupported = options.supportedLanguages.map((l) =>
      options.ignoreCase ? l.toLowerCase() : l
    )

    logger.debug(`normalizeLanguage(lang=<${typeof lang}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}]): compLang → <${typeof compLang}>`, { "event.action": "normalizeLanguage" });
    logger.debug(`normalizeLanguage(lang=<${typeof lang}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}]): compSupported → <${typeof compSupported}>`, { "event.action": "normalizeLanguage" });
    // Exact match
    const exactIndex = compSupported.indexOf(compLang)
    if (exactIndex !== -1) {
      logger.debug(`normalizeLanguage(lang=<${typeof lang}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}]): exactIndex → ${exactIndex}`, { "event.action": "normalizeLanguage" });
      return options.supportedLanguages[exactIndex]
    }

    // Progressive truncation (RFC 4647 Lookup)
    let longestMatchIndex = -1
    let longestMatchLength = -1
    for (let i = 0; i < compSupported.length; i++) {
      const candidate = compSupported[i]
      if (
        candidate.length < compLang.length &&
        candidate.length > longestMatchLength &&
        compLang.startsWith(candidate) &&
        compLang[candidate.length] === '-'
      ) {
        longestMatchIndex = i
        longestMatchLength = candidate.length
      }
    }
    if (longestMatchIndex !== -1) {
      return options.supportedLanguages[longestMatchIndex]
    }

    return undefined
  } catch {
    logger.error(`Exception in normalizeLanguage(lang=<${typeof lang}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}]): (no error binding)`, { "event.action": "normalizeLanguage", "event.category": "process" });
    logger.debug(`<<< Exiting normalizeLanguage(lang=<${typeof lang}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "normalizeLanguage" });
    return undefined
  }
}

/**
 * Detects language from query parameter
 */
export const detectFromQuery = (c: Context, options: DetectorOptions): string | undefined => {
  logger.debug(`>>> Entering detectFromQuery(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "detectFromQuery" });
  const query = c.req.query(options.lookupQueryString)
  logger.debug(`detectFromQuery(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}]): query → <${typeof query}>`, { "event.action": "detectFromQuery" });
  logger.debug(`<<< Exiting detectFromQuery(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "detectFromQuery" });
  return normalizeLanguage(query, options)
}

/**
 * Detects language from cookie
 */
export const detectFromCookie = (c: Context, options: DetectorOptions): string | undefined => {
  logger.debug(`>>> Entering detectFromCookie(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "detectFromCookie" });
  const cookie = getCookie(c, options.lookupCookie)
  logger.debug(`detectFromCookie(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}]): cookie → <redacted>`, { "event.action": "detectFromCookie" });
  logger.debug(`<<< Exiting detectFromCookie(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "detectFromCookie" });
  return normalizeLanguage(cookie, options)
}

/**
 * Detects language from Accept-Language header
 */
export function detectFromHeader(c: Context, options: DetectorOptions): string | undefined {
  logger.debug(`>>> Entering detectFromHeader(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "detectFromHeader" });
  try {
    const acceptLanguage = c.req.header(options.lookupFromHeaderKey)
    if (!acceptLanguage) {
      logger.debug(`detectFromHeader(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}]): acceptLanguage → <${typeof acceptLanguage}>`, { "event.action": "detectFromHeader" });
      return undefined
    }

    const languages = parseAcceptLanguage(acceptLanguage)
    for (const { lang } of languages) {
      logger.debug(`detectFromHeader(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}]): languages → <${typeof languages}>`, { "event.action": "detectFromHeader" });
      const normalizedLang = normalizeLanguage(lang, options)
      if (normalizedLang) {
        logger.debug(`detectFromHeader(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}]): normalizedLang → <${typeof normalizedLang}>`, { "event.action": "detectFromHeader" });
        return normalizedLang
      }
    }
    return undefined
  } catch {
    logger.error(`Exception in detectFromHeader(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}]): (no error binding)`, { "event.action": "detectFromHeader", "event.category": "process" });
    logger.debug(`<<< Exiting detectFromHeader(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "detectFromHeader" });
    return undefined
  }
}

/**
 * Detects language from URL path
 */
export function detectFromPath(c: Context, options: DetectorOptions): string | undefined {
  logger.debug(`>>> Entering detectFromPath(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "detectFromPath" });
  const url = new URL(c.req.url)
  const pathSegments = url.pathname.split('/').filter(Boolean)
  const langSegment = pathSegments[options.lookupFromPathIndex]
  logger.debug(`detectFromPath(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}]): url → <${typeof url}>`, { "event.action": "detectFromPath" });
  logger.debug(`detectFromPath(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}]): pathSegments → <${typeof pathSegments}>`, { "event.action": "detectFromPath" });
  logger.debug(`<<< Exiting detectFromPath(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "detectFromPath" });
  return normalizeLanguage(langSegment, options)
}

/**
 * Collection of all language detection strategies
 */
export const detectors = {
  querystring: detectFromQuery,
  cookie: detectFromCookie,
  header: detectFromHeader,
  path: detectFromPath,
} as const

/** Type for detector functions */
export type DetectorFunction = (c: Context, options: DetectorOptions) => string | undefined

/** Type-safe detector map */
export type Detectors = Record<keyof typeof detectors, DetectorFunction>

/**
 * Validate detector options
 * @param options Detector options to validate
 * @throws Error if options are invalid
 */
export function validateOptions(options: DetectorOptions): void {
  logger.debug(`>>> Entering validateOptions(options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "validateOptions" });
  if (!options.supportedLanguages.includes(options.fallbackLanguage)) {
    throw new Error('Fallback language must be included in supported languages')
  }

  if (options.lookupFromPathIndex < 0) {
    throw new Error('Path index must be non-negative')
  }

  if (!options.order.every((detector) => Object.keys(detectors).includes(detector))) {
    throw new Error('Invalid detector type in order array')
  }
  logger.debug(`<<< Exiting validateOptions(options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "validateOptions" });
}

/**
 * Cache detected language
 */
function cacheLanguage(c: Context, language: string, options: DetectorOptions): void {
  logger.debug(`>>> Entering cacheLanguage(c=<${typeof c}>,language=<${typeof language}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "cacheLanguage" });
  if (!Array.isArray(options.caches) || !options.caches.includes('cookie')) {
    return
  }

  try {
    setCookie(c, options.lookupCookie, language, options.cookieOptions)
  } catch (error) {
    if (options.debug) {
      console.error('Failed to cache language:', error)
    }
  }
  logger.debug(`<<< Exiting cacheLanguage(c=<${typeof c}>,language=<${typeof language}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "cacheLanguage" });
}

/**
 * Detect language from request
 */
const detectLanguage = (c: Context, options: DetectorOptions): string => {
  logger.debug(`>>> Entering detectLanguage(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "detectLanguage" });
  let detectedLang: string | undefined

  for (const detectorName of options.order) {
    const detector = detectors[detectorName]

    try {
      detectedLang = detector(c, options)
      if (detectedLang) {
        if (options.debug) {
          console.log(`Language detected from ${detectorName}: ${detectedLang}`)
        }
        break
      }
    } catch (error) {
      if (options.debug) {
        console.error(`Error in ${detectorName} detector:`, error)
      }
      continue
    }
  }

  const finalLang = detectedLang || options.fallbackLanguage

  if (detectedLang && options.caches) {
    cacheLanguage(c, finalLang, options)
  }

  logger.debug(`<<< Exiting detectLanguage(c=<${typeof c}>,options=[lookupFromPathIndex=${options?.lookupFromPathIndex}])`, { "event.action": "detectLanguage" });
  return finalLang
}

/**
 * Language detector middleware factory
 * @param userOptions Configuration options for the language detector
 * @returns Hono middleware function
 *
 * @example
 * ```ts
 * type Variables = LanguageVariables
 * const app = new Hono<{ Variables: Variables }>()
 *
 * app.use(
 *   languageDetector({
 *     supportedLanguages: ['en', 'ja'], // Must include fallback
 *     fallbackLanguage: 'en', // Required
 *   })
 * )
 *
 * app.get('/', (c) => {
 *   const lang = c.get('language')
 *   return c.text(`Current language: ${lang}`)
 * })
 * ```
 */
export const languageDetector = (userOptions: Partial<DetectorOptions>): MiddlewareHandler => {
  logger.debug(`>>> Entering languageDetector(userOptions=<${typeof userOptions}>)`, { "event.action": "languageDetector" });
  const options: DetectorOptions = {
    ...DEFAULT_OPTIONS,
    ...userOptions,
    cookieOptions: {
      ...DEFAULT_OPTIONS.cookieOptions,
      ...userOptions.cookieOptions,
    },
  }

  validateOptions(options)

  logger.debug(`<<< Exiting languageDetector(userOptions=<${typeof userOptions}>)`, { "event.action": "languageDetector" });
  return async function languageDetector(ctx, next) {
    const lang = detectLanguage(ctx, options)
    ctx.set('language', lang)
    await next()
  }
}
