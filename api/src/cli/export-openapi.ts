import { writeFile } from 'node:fs/promises'
import { createApp } from '../create-app.js'
import { buildOpenApi } from '../docs/swagger.js'

const app = await createApp({ logger: ['error', 'warn'] })
await writeFile('docs/openapi.json', `${JSON.stringify(buildOpenApi(app), null, 2)}\n`)
await app.close()
console.log('docs/openapi.json atualizado.')
