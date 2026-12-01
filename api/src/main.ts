import { Logger } from '@nestjs/common'
import { createApp } from './app.js'
import { Env } from './config/env.js'

const app = await createApp()
const env = app.get(Env)
await app.listen(env.PORT, '0.0.0.0')
new Logger('API').log(`No ar em ${env.PUBLIC_URL}${env.SWAGGER_ENABLED ? ` · documentação em ${env.PUBLIC_URL}/docs` : ''}`)
