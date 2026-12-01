import type { INestApplication } from '@nestjs/common'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'

const DESCRIPTION = `API da loja de e-books e do blog da Nutri Lorena Mendes.

**Autenticação:** \`POST /auth/login\` devolve um access token (15 min) e um refresh token. Envie o primeiro em
\`Authorization: Bearer <token>\` e use \`POST /auth/refresh\` para renovar. Toda rota exige login, exceto as públicas
(sem cadeado). As rotas **Admin** exigem o papel \`admin\`.

**Erros:** \`{ statusCode, message, error }\`, com \`message\` (texto ou lista) pronta para mostrar na tela.

**Formato:** JSON em camelCase, datas ISO 8601 em UTC, valores em reais.`

export function buildOpenApi(app: INestApplication) {
  const config = new DocumentBuilder().setTitle('Nutri Lorena Mendes — API').setDescription(DESCRIPTION).setVersion('1.0.0').addBearerAuth().build()
  return SwaggerModule.createDocument(app, config)
}

/** Interface em /docs e especificação em /docs-json. */
export function setupSwagger(app: INestApplication) {
  SwaggerModule.setup('docs', app, buildOpenApi(app), { customSiteTitle: 'API Nutri Lorena Mendes', swaggerOptions: { persistAuthorization: false } })
}
