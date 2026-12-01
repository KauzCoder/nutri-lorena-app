// Cria o .env a partir do .env.example com segredos aleatórios. Nunca sobrescreve nem imprime segredos.
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const target = new URL('../.env', import.meta.url)
if (existsSync(target)) {
  console.log('.env já existe: nada foi alterado.')
  process.exit(0)
}
const secret = () => randomBytes(48).toString('base64url')
const dbPassword = randomBytes(24).toString('hex')
const content = readFileSync(new URL('../.env.example', import.meta.url), 'utf8')
  .replace(/^JWT_ACCESS_SECRET=.*$/m, `JWT_ACCESS_SECRET=${secret()}`)
  .replace(/^POSTGRES_PASSWORD=.*$/m, `POSTGRES_PASSWORD=${dbPassword}`)
  .replace('TROQUE_A_SENHA', dbPassword)
writeFileSync(target, content, { mode: 0o600 })
console.log('.env criado com segredos aleatórios.')
