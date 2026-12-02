import { loadEnvFile } from 'node:process'
import { defineConfig } from 'prisma/config'

try {
  loadEnvFile('.env')
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
}

// Migrações precisam de conexão em modo sessão. Na Vercel, DATABASE_URL usa o pooler de transações
// (porta 6543) e DIRECT_URL aponta para o modo sessão (porta 5432).
const url = process.env.DIRECT_URL || process.env.DATABASE_URL

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Sem URL (ex.: build da imagem) o `prisma generate` continua funcionando.
  ...(url ? { datasource: { url } } : {}),
})
