const logger = console;
/**
 * @module
 * Type definitions for JWT utilities.
 */

export class JwtAlgorithmNotImplemented extends Error {
  constructor(alg: string) {
    super(`${alg} is not an implemented algorithm`)
    logger.debug(`>>> Entering constructor(alg=<${typeof alg}>)`, { "event.action": "constructor" });
    this.name = 'JwtAlgorithmNotImplemented'
    logger.debug(`constructor(alg=<${typeof alg}>): this.name → <${typeof this.name}>`, { "event.action": "constructor" });
    logger.debug(`<<< Exiting constructor(alg=<${typeof alg}>)`, { "event.action": "constructor" });
  }
}

export class JwtAlgorithmRequired extends Error {
  constructor() {
    super('JWT verification requires "alg" option to be specified')
    logger.debug('>>> Entering constructor()', { "event.action": "constructor" });
    this.name = 'JwtAlgorithmRequired'
    logger.debug(`constructor(): this.name → <${typeof this.name}>`, { "event.action": "constructor" });
    logger.debug('<<< Exiting constructor()', { "event.action": "constructor" });
  }
}

export class JwtAlgorithmMismatch extends Error {
  constructor(expected: string, actual: string) {
    super(`JWT algorithm mismatch: expected "${expected}", got "${actual}"`)
    logger.debug(`>>> Entering constructor(expected=<${typeof expected}>,actual=<${typeof actual}>)`, { "event.action": "constructor" });
    this.name = 'JwtAlgorithmMismatch'
    logger.debug(`constructor(expected=<${typeof expected}>,actual=<${typeof actual}>): this.name → <${typeof this.name}>`, { "event.action": "constructor" });
    logger.debug(`<<< Exiting constructor(expected=<${typeof expected}>,actual=<${typeof actual}>)`, { "event.action": "constructor" });
  }
}

export class JwtTokenInvalid extends Error {
  constructor(token: string) {
    super(`invalid JWT token: ${token}`)
    logger.debug(`>>> Entering constructor(token=<redacted>)`, { "event.action": "constructor" });
    this.name = 'JwtTokenInvalid'
    logger.debug(`constructor(token=<redacted>): this.name → <${typeof this.name}>`, { "event.action": "constructor" });
    logger.debug(`<<< Exiting constructor(token=<redacted>)`, { "event.action": "constructor" });
  }
}

export class JwtTokenNotBefore extends Error {
  constructor(token: string) {
    super(`token (${token}) is being used before it's valid`)
    this.name = 'JwtTokenNotBefore'
  }
}

export class JwtTokenExpired extends Error {
  constructor(token: string) {
    super(`token (${token}) expired`)
    this.name = 'JwtTokenExpired'
  }
}

export class JwtTokenIssuedAt extends Error {
  constructor(currentTimestamp: number, iat: number) {
    super(
      `Invalid "iat" claim, must be a valid number lower than "${currentTimestamp}" (iat: "${iat}")`
    )
    logger.debug(`>>> Entering constructor(currentTimestamp=${currentTimestamp},iat=${iat})`, { "event.action": "constructor", "logrite.currentTimestamp": currentTimestamp, "logrite.iat": iat });
    this.name = 'JwtTokenIssuedAt'
    logger.debug(`constructor(currentTimestamp=${currentTimestamp},iat=${iat}): this.name → <${typeof this.name}>`, { "event.action": "constructor", "logrite.currentTimestamp": currentTimestamp, "logrite.iat": iat });
    logger.debug(`<<< Exiting constructor(currentTimestamp=${currentTimestamp},iat=${iat})`, { "event.action": "constructor", "logrite.currentTimestamp": currentTimestamp, "logrite.iat": iat });
  }
}

export class JwtTokenIssuer extends Error {
  constructor(expected: string | RegExp, iss: string | null) {
    super(`expected issuer "${expected}", got ${iss ? `"${iss}"` : 'none'} `)
    logger.debug(`>>> Entering constructor(expected=<${typeof expected}>,iss=<${typeof iss}>)`, { "event.action": "constructor" });
    this.name = 'JwtTokenIssuer'
    logger.debug(`constructor(expected=<${typeof expected}>,iss=<${typeof iss}>): this.name → <${typeof this.name}>`, { "event.action": "constructor" });
    logger.debug(`<<< Exiting constructor(expected=<${typeof expected}>,iss=<${typeof iss}>)`, { "event.action": "constructor" });
  }
}

export class JwtHeaderInvalid extends Error {
  constructor(header: object) {
    super(`jwt header is invalid: ${JSON.stringify(header)}`)
    logger.debug(`>>> Entering constructor(header=<${typeof header}>)`, { "event.action": "constructor" });
    this.name = 'JwtHeaderInvalid'
    logger.debug(`constructor(header=<${typeof header}>): this.name → <${typeof this.name}>`, { "event.action": "constructor" });
    logger.debug(`<<< Exiting constructor(header=<${typeof header}>)`, { "event.action": "constructor" });
  }
}

export class JwtHeaderRequiresKid extends Error {
  constructor(header: object) {
    super(`required "kid" in jwt header: ${JSON.stringify(header)}`)
    this.name = 'JwtHeaderRequiresKid'
  }
}

export class JwtSymmetricAlgorithmNotAllowed extends Error {
  constructor(alg: string) {
    super(`symmetric algorithm "${alg}" is not allowed for JWK verification`)
    this.name = 'JwtSymmetricAlgorithmNotAllowed'
  }
}

export class JwtAlgorithmNotAllowed extends Error {
  constructor(alg: string, allowedAlgorithms: readonly string[]) {
    super(`algorithm "${alg}" is not in the allowed list: [${allowedAlgorithms.join(', ')}]`)
    logger.debug(`>>> Entering constructor(alg=<${typeof alg}>,allowedAlgorithms=<${typeof allowedAlgorithms}>)`, { "event.action": "constructor" });
    this.name = 'JwtAlgorithmNotAllowed'
    logger.debug(`constructor(alg=<${typeof alg}>,allowedAlgorithms=<${typeof allowedAlgorithms}>): this.name → <${typeof this.name}>`, { "event.action": "constructor" });
    logger.debug(`<<< Exiting constructor(alg=<${typeof alg}>,allowedAlgorithms=<${typeof allowedAlgorithms}>)`, { "event.action": "constructor" });
  }
}

export class JwtTokenSignatureMismatched extends Error {
  constructor(token: string) {
    super(`token(${token}) signature mismatched`)
    this.name = 'JwtTokenSignatureMismatched'
  }
}

export class JwtPayloadRequiresAud extends Error {
  constructor(payload: object) {
    super(`required "aud" in jwt payload: ${JSON.stringify(payload)}`)
    logger.debug(`>>> Entering constructor(payload=<${typeof payload}>)`, { "event.action": "constructor" });
    this.name = 'JwtPayloadRequiresAud'
    logger.debug(`constructor(payload=<${typeof payload}>): this.name → <${typeof this.name}>`, { "event.action": "constructor" });
    logger.debug(`<<< Exiting constructor(payload=<${typeof payload}>)`, { "event.action": "constructor" });
  }
}

export class JwtTokenAudience extends Error {
  constructor(expected: string | string[] | RegExp, aud: string | string[]) {
    super(
      `expected audience "${
        Array.isArray(expected) ? expected.join(', ') : expected
      }", got "${aud}"`
    )
    logger.debug(`>>> Entering constructor(expected=<${typeof expected}>,aud=<${typeof aud}>)`, { "event.action": "constructor" });
    this.name = 'JwtTokenAudience'
    logger.debug(`constructor(expected=<${typeof expected}>,aud=<${typeof aud}>): this.name → <${typeof this.name}>`, { "event.action": "constructor" });
    logger.debug(`<<< Exiting constructor(expected=<${typeof expected}>,aud=<${typeof aud}>)`, { "event.action": "constructor" });
  }
}

export enum CryptoKeyUsage {
  Encrypt = 'encrypt',
  Decrypt = 'decrypt',
  Sign = 'sign',
  Verify = 'verify',
  DeriveKey = 'deriveKey',
  DeriveBits = 'deriveBits',
  WrapKey = 'wrapKey',
  UnwrapKey = 'unwrapKey',
}

/**
 * JWT Payload
 */
export type JWTPayload = {
  [key: string]: unknown
  /**
   * The token is checked to ensure it has not expired.
   */
  exp?: number
  /**
   * The token is checked to ensure it is not being used before a specified time.
   */
  nbf?: number
  /**
   * The token is checked to ensure it is not issued in the future.
   */
  iat?: number
  /**
   * The token is checked to ensure it has been issued by a trusted issuer.
   */
  iss?: string

  /**
   * The token is checked to ensure it is intended for a specific audience.
   */
  aud?: string | string[]
}

export type { HonoJsonWebKey } from './jws'
