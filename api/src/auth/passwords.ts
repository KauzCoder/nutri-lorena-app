import { hash, verify } from '@node-rs/argon2'

// Argon2id com os parâmetros mínimos recomendados pela OWASP (19 MiB, 2 iterações).
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 }

export const hashPassword = (password: string) => hash(password, OPTIONS)

let decoy: Promise<string> | undefined

/** Sem hash (conta inexistente) gasta o mesmo tempo, para não revelar quais e-mails existem. */
export async function verifyPassword(stored: string | undefined, password: string) {
  decoy ??= hashPassword('conta-inexistente')
  const matches = await verify(stored ?? (await decoy), password)
  return stored !== undefined && matches
}
