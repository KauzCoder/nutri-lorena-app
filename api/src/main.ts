import { Logger } from '@nestjs/common'
import { Env } from './config/env.js'
import { createApp } from './create-app.js'

/** Sobe o servidor HTTP (Docker, Render, `npm run dev` e Vercel, que usa src/app.ts para chegar aqui). */
async function bootstrap() {
  const app = await createApp()
  const env = app.get(Env)
  await app.listen(env.PORT, '0.0.0.0')
  new Logger('API').log(`No ar em ${env.PUBLIC_URL}${env.SWAGGER_ENABLED ? ` · documentação em ${env.PUBLIC_URL}/docs` : ''}`)
}

void bootstrap()
