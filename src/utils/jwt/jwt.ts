/**
 * @module
 * JSON Web Token (JWT)
 * https://datatracker.ietf.org/doc/html/rfc7519
 */

import { decodeBase64Url, encodeBase64Url } from '../../utils/encode'
import { AlgorithmTypes } from './jwa'
import type { AsymmetricAlgorithm, SignatureAlgorithm, SymmetricAlgorithm } from './jwa'
import { signing, verifying } from './jws'
import type { HonoJsonWebKey, SignatureKey } from './jws'
import {
  JwtAlgorithmMismatch,
  JwtAlgorithmNotAllowed,
  JwtAlgorithmRequired,
  JwtHeaderInvalid,
  JwtHeaderRequiresKid,
  JwtPayloadRequiresAud,
  JwtSymmetricAlgorithmNotAllowed,
  JwtTokenAudience,
  JwtTokenExpired,
  JwtTokenInvalid,
  JwtTokenIssuedAt,
  JwtTokenIssuer,
  JwtTokenNotBefore,
  JwtTokenSignatureMismatched,
} from './types'
import type { JWTPayload } from './types'
import { utf8Decoder, utf8Encoder } from './utf8'
const logger = console;

const encodeJwtPart = (part: unknown): string =>
  encodeBase64Url(utf8Encoder.encode(JSON.stringify(part)).buffer).replace(/=/g, '')
const encodeSignaturePart = (buf: ArrayBufferLike): string => encodeBase64Url(buf).replace(/=/g, '')

const decodeJwtPart = (part: string): TokenHeader | JWTPayload | undefined =>
  JSON.parse(utf8Decoder.decode(decodeBase64Url(part)))

export interface TokenHeader {
  alg: SignatureAlgorithm
  typ?: 'JWT'
  kid?: string
}

export function isTokenHeader(obj: unknown): obj is TokenHeader {
  logger.debug(`>>> Entering isTokenHeader(obj=<${typeof obj}>)`, { "event.action": "isTokenHeader" });
  if (typeof obj === 'object' && obj !== null) {
    const objWithAlg = obj as { [key: string]: unknown }
    return (
      'alg' in objWithAlg &&
      Object.values(AlgorithmTypes).includes(objWithAlg.alg as AlgorithmTypes) &&
      (!('typ' in objWithAlg) || objWithAlg.typ === 'JWT')
    )
  }
  logger.debug(`<<< Exiting isTokenHeader(obj=<${typeof obj}>)`, { "event.action": "isTokenHeader" });
  return false
}

export const sign = async (
  payload: JWTPayload,
  privateKey: SignatureKey,
  alg: SignatureAlgorithm = 'HS256'
): Promise<string> => {
  const encodedPayload = encodeJwtPart(payload)
  let encodedHeader
  if (typeof privateKey === 'object' && 'alg' in privateKey) {
    alg = privateKey.alg as SignatureAlgorithm
    encodedHeader = encodeJwtPart({ alg, typ: 'JWT', kid: privateKey.kid })
  } else {
    encodedHeader = encodeJwtPart({ alg, typ: 'JWT' })
  }

  const partialToken = `${encodedHeader}.${encodedPayload}`

  const signaturePart = await signing(privateKey, alg, utf8Encoder.encode(partialToken))
  const signature = encodeSignaturePart(signaturePart)

  return `${partialToken}.${signature}`
}

export type VerifyOptions = {
  /** The expected issuer used for verifying the token */
  iss?: string | RegExp
  /** Verify the `nbf` claim (default: `true`) */
  nbf?: boolean
  /** Verify the `exp` claim (default: `true`) */
  exp?: boolean
  /** Verify the `iat` claim (default: `true`) */
  iat?: boolean
  /** Acceptable audience(s) for the token */
  aud?: string | string[] | RegExp
}

export type VerifyOptionsWithAlg = {
  /** The algorithm used for decoding the token */
  alg: SignatureAlgorithm
} & VerifyOptions

export const verify = async (
  token: string,
  publicKey: SignatureKey,
  algOrOptions: SignatureAlgorithm | VerifyOptionsWithAlg
): Promise<JWTPayload> => {
  logger.debug(`>>> Entering verify(token=<redacted>,publicKey=<${typeof publicKey}>,algOrOptions=<${typeof algOrOptions}>)`, { "event.action": "verify" });
  if (!algOrOptions) {
    throw new JwtAlgorithmRequired()
  }

  const {
    alg,
    iss,
    nbf = true,
    exp = true,
    iat = true,
    aud,
  } = typeof algOrOptions === 'string' ? { alg: algOrOptions } : algOrOptions

  if (!alg) {
    throw new JwtAlgorithmRequired()
  }

  const tokenParts = token.split('.')
  if (tokenParts.length !== 3) {
    logger.debug(`verify(token=<redacted>,publicKey=<${typeof publicKey}>,algOrOptions=<${typeof algOrOptions}>): tokenParts → <redacted>`, { "event.action": "verify" });
    throw new JwtTokenInvalid(token)
  }

  const { header, payload } = decode(token)
  if (!isTokenHeader(header)) {
    throw new JwtHeaderInvalid(header)
  }
  if (header.alg !== alg) {
    throw new JwtAlgorithmMismatch(alg, header.alg)
  }
  const now = Math.floor(Date.now() / 1000)
  if (nbf && payload.nbf !== undefined) {
    logger.debug(`verify(token=<redacted>,publicKey=<${typeof publicKey}>,algOrOptions=<${typeof algOrOptions}>): now → <${typeof now}>`, { "event.action": "verify" });
    if (typeof payload.nbf !== 'number' || !Number.isFinite(payload.nbf) || payload.nbf > now) {
      throw new JwtTokenNotBefore(token)
    }
  }
  if (exp && payload.exp !== undefined) {
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= now) {
      throw new JwtTokenExpired(token)
    }
  }
  if (iat && payload.iat !== undefined) {
    if (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat) || now < payload.iat) {
      throw new JwtTokenIssuedAt(now, payload.iat)
    }
  }
  if (iss) {
    if (!payload.iss) {
      throw new JwtTokenIssuer(iss, null)
    }
    if (typeof iss === 'string' && payload.iss !== iss) {
      throw new JwtTokenIssuer(iss, payload.iss)
    }
    if (iss instanceof RegExp && !iss.test(payload.iss)) {
      throw new JwtTokenIssuer(iss, payload.iss)
    }
  }

  if (aud) {
    if (!payload.aud) {
      throw new JwtPayloadRequiresAud(payload)
    }

    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud]
    const matched = audiences.some((payloadAud): boolean =>
      aud instanceof RegExp
        ? aud.test(payloadAud)
        : typeof aud === 'string'
          ? payloadAud === aud
          : Array.isArray(aud) && aud.includes(payloadAud)
    )
    if (!matched) {
      logger.debug(`verify(token=<redacted>,publicKey=<${typeof publicKey}>,algOrOptions=<${typeof algOrOptions}>): audiences → <${typeof audiences}>`, { "event.action": "verify" });
      logger.debug(`verify(token=<redacted>,publicKey=<${typeof publicKey}>,algOrOptions=<${typeof algOrOptions}>): matched → <${typeof matched}>`, { "event.action": "verify" });
      throw new JwtTokenAudience(aud, payload.aud)
    }
  }

  const headerPayload = token.substring(0, token.lastIndexOf('.'))
  const verified = await verifying(
    publicKey,
    alg,
    decodeBase64Url(tokenParts[2]),
    utf8Encoder.encode(headerPayload)
  )
  if (!verified) {
    logger.debug(`verify(token=<redacted>,publicKey=<${typeof publicKey}>,algOrOptions=<${typeof algOrOptions}>): headerPayload → <${typeof headerPayload}>`, { "event.action": "verify" });
    throw new JwtTokenSignatureMismatched(token)
  }

  logger.debug(`<<< Exiting verify(token=<redacted>,publicKey=<${typeof publicKey}>,algOrOptions=<${typeof algOrOptions}>)`, { "event.action": "verify" });
  return payload
}

// Symmetric algorithms that are not allowed for JWK verification
const symmetricAlgorithms: SymmetricAlgorithm[] = [
  AlgorithmTypes.HS256,
  AlgorithmTypes.HS384,
  AlgorithmTypes.HS512,
]

export const verifyWithJwks = async (
  token: string,
  options: {
    keys?: HonoJsonWebKey[]
    jwks_uri?: string
    verification?: VerifyOptions
    allowedAlgorithms: readonly AsymmetricAlgorithm[]
  },
  init?: RequestInit
): Promise<JWTPayload> => {
  logger.debug(`>>> Entering verifyWithJwks(token=<redacted>,options=<${typeof options}>,init=<${typeof init}>)`, { "event.action": "verifyWithJwks" });
  const verifyOpts = options.verification || {}

  const header = decodeHeader(token)

  logger.debug(`verifyWithJwks(token=<redacted>,options=<${typeof options}>,init=<${typeof init}>): header → <${typeof header}>`, { "event.action": "verifyWithJwks" });
  if (!isTokenHeader(header)) {
    throw new JwtHeaderInvalid(header)
  }
  if (!header.kid) {
    throw new JwtHeaderRequiresKid(header)
  }

  // Reject symmetric algorithms (HS256, HS384, HS512) to prevent algorithm confusion attacks
  if (symmetricAlgorithms.includes(header.alg as SymmetricAlgorithm)) {
    throw new JwtSymmetricAlgorithmNotAllowed(header.alg)
  }

  // Validate against allowed algorithms
  if (!options.allowedAlgorithms.includes(header.alg as AsymmetricAlgorithm)) {
    throw new JwtAlgorithmNotAllowed(header.alg, options.allowedAlgorithms)
  }

  let verifyKeys = options.keys ? [...options.keys] : undefined

  if (options.jwks_uri) {
    const response = await fetch(options.jwks_uri, init)
    if (!response.ok) {
      const _start_verifyWithJwks_197 = Date.now();
      logger.debug(`verifyWithJwks(token=<redacted>,options=<${typeof options}>,init=<${typeof init}>): response → <${typeof response}>`, { "event.action": "verifyWithJwks" });
      throw new Error(`failed to fetch JWKS from ${options.jwks_uri}`)
    }
    const data = (await response.json()) as { keys?: JsonWebKey[] }
    logger.debug(`verifyWithJwks(token=<redacted>,options=<${typeof options}>,init=<${typeof init}>): data → <${typeof data}>`, { "event.action": "verifyWithJwks" });
    if (!data.keys) {
      throw new Error('invalid JWKS response. "keys" field is missing')
    }
    if (!Array.isArray(data.keys)) {
      throw new Error('invalid JWKS response. "keys" field is not an array')
    }
    verifyKeys ??= []
    verifyKeys.push(...(data.keys as HonoJsonWebKey[]))
  } else if (!verifyKeys) {
    throw new Error('verifyWithJwks requires options for either "keys" or "jwks_uri" or both')
  }

  const matchingKey = verifyKeys.find((key) => key.kid === header.kid)
  if (!matchingKey) {
    logger.debug(`verifyWithJwks(token=<redacted>,options=<${typeof options}>,init=<${typeof init}>): matchingKey → <${typeof matchingKey}>`, { "event.action": "verifyWithJwks" });
    throw new JwtTokenInvalid(token)
  }

  // Verify that JWK's alg matches JWT header's alg when JWK has alg field
  if (matchingKey.alg && matchingKey.alg !== header.alg) {
    throw new JwtAlgorithmMismatch(matchingKey.alg, header.alg)
  }

  logger.debug(`<<< Exiting verifyWithJwks(token=<redacted>,options=<${typeof options}>,init=<${typeof init}>)`, { "event.action": "verifyWithJwks" });
  return await verify(token, matchingKey, {
    alg: header.alg,
    ...verifyOpts,
  })
}

export const decode = (token: string): { header: TokenHeader; payload: JWTPayload } => {
  logger.debug(`>>> Entering decode(token=<redacted>)`, { "event.action": "decode" });
  const parts = token.split('.')
  if (parts.length !== 3) {
    logger.debug(`decode(token=<redacted>): parts → <${typeof parts}>`, { "event.action": "decode" });
    throw new JwtTokenInvalid(token)
  }
  try {
    const header = decodeJwtPart(parts[0]) as TokenHeader
    logger.debug(`decode(token=<redacted>): header → <${typeof header}>`, { "event.action": "decode" });
    const payload = decodeJwtPart(parts[1]) as JWTPayload
    return {
      header,
      payload,
    }
    logger.debug(`<<< Exiting decode(token=<redacted>)`, { "event.action": "decode" });
  } catch {
    logger.error(`Exception in decode(token=<redacted>): (no error binding)`, { "event.action": "decode", "event.category": "process" });
    throw new JwtTokenInvalid(token)
  }
}

export const decodeHeader = (token: string): TokenHeader => {
  logger.debug(`>>> Entering decodeHeader(token=<redacted>)`, { "event.action": "decodeHeader" });
  const parts = token.split('.')
  if (parts.length !== 3) {
    logger.debug(`decodeHeader(token=<redacted>): parts → <${typeof parts}>`, { "event.action": "decodeHeader" });
    throw new JwtTokenInvalid(token)
  }
  try {
    logger.debug(`<<< Exiting decodeHeader(token=<redacted>)`, { "event.action": "decodeHeader" });
    return decodeJwtPart(parts[0]) as TokenHeader
  } catch {
    logger.error(`Exception in decodeHeader(token=<redacted>): (no error binding)`, { "event.action": "decodeHeader", "event.category": "process" });
    throw new JwtTokenInvalid(token)
  }
}
