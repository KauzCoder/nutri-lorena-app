import 'reflect-metadata'
import type { NestApplicationOptions } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import * as helmetPackage from 'helmet'
import { AppModule } from './app.module.js'
import { validationPipe } from './common/validation.js'
import { Env } from './config/env.js'
import { setupSwagger } from './docs/swagger.js'

// O helmet publica versões ESM e CommonJS com tipos diferentes. Aqui (ESM) o default é a função;
// no build da Vercel (CommonJS) o import chega como o próprio módulo. Funciona nos dois.
type Helmet = (typeof import('helmet'))['default']
const helmet = ((helmetPackage as unknown as { default?: Helmet }).default ?? helmetPackage) as Helmet

/** Monta a aplicação sem abrir a porta (usado pelo servidor, testes e exportação do OpenAPI). */
export async function createApp(options: NestApplicationOptions = {}) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, options)
  return configureApp(app)
}

/** Aplica a mesma configuração ao servidor e às instâncias usadas nos testes. */
export function configureApp(app: NestExpressApplication) {
  const env = app.get(Env)
  const https = env.PUBLIC_URL.startsWith('https://')

  if (env.TRUST_PROXY_HOPS > 0) app.set('trust proxy', env.TRUST_PROXY_HOPS)
  app.use(
    helmet({
      // As imagens de /media são usadas pelo app web, em outra origem.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: https ? [] : null } },
      hsts: https,
    }),
  )
  // Aplicativo nativo não usa CORS; a lista vale para navegadores.
  const origins = [env.WEB_URL, ...env.CORS_ORIGINS.split(',')].map((o) => o?.trim()).filter((o): o is string => !!o)
  app.enableCors({ origin: origins, allowedHeaders: ['Authorization', 'Content-Type', 'Accept'] })
  // Depois do CORS: o navegador também precisa conseguir ler os erros de corpo inválido.
  app.useBodyParser('json', { limit: '1mb' })
  app.useGlobalPipes(validationPipe())
  app.enableShutdownHooks()
  if (env.SWAGGER_ENABLED) setupSwagger(app)
  return app
}
