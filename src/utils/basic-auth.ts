import { decodeBase64 } from './encode'
const logger = console;

const CREDENTIALS_REGEXP = /^ *(?:[Bb][Aa][Ss][Ii][Cc]) +([A-Za-z0-9._~+/-]+=*) *$/
const USER_PASS_REGEXP = /^([^:]*):(.*)$/
const utf8Decoder = new TextDecoder()

export type Auth = (req: Request) => { username: string; password: string } | undefined

export const auth: Auth = (req: Request) => {
  logger.debug(`>>> Entering auth(req=<${typeof req}>)`, { "event.action": "auth" });
  const match = CREDENTIALS_REGEXP.exec(req.headers.get('Authorization') || '')
  if (!match) {
    logger.debug(`auth(req=<${typeof req}>): match → <${typeof match}>`, { "event.action": "auth" });
    return undefined
  }

  let userPass = undefined
  // If an invalid string is passed to atob(), it throws a `DOMException`.
  try {
    userPass = USER_PASS_REGEXP.exec(utf8Decoder.decode(decodeBase64(match[1])))
  } catch {} // Do nothing
  logger.error(`Exception in auth(req=<${typeof req}>): (no error binding)`, { "event.action": "auth", "event.category": "process" });

  if (!userPass) {
    return undefined
  }

  logger.debug(`<<< Exiting auth(req=<${typeof req}>)`, { "event.action": "auth" });
  return { username: userPass[1], password: userPass[2] }
}
