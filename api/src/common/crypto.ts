import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

/** Token opaco de 256 bits, seguro para URL. */
export const randomToken = () => randomBytes(32).toString('base64url')

/** Tokens têm entropia alta, então SHA-256 basta para guardá-los (senhas usam Argon2id). */
export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

export const hmacSha256 = (secret: string, value: string) => createHmac('sha256', secret).update(value).digest('hex')

/** Comparação em tempo constante de dois textos. */
export function safeEqual(a: string, b: string) {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}
