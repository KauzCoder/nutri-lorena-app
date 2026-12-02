import { z } from 'zod'

const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value)
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(emptyToUndefined, schema.optional())
const int = (fallback: number, min = 1) => z.preprocess(emptyToUndefined, z.coerce.number().int().min(min).default(fallback))
const flag = (fallback: boolean) =>
  z.preprocess(emptyToUndefined, z.enum(['true', 'false']).default(fallback ? 'true' : 'false')).transform((v) => v === 'true')
const url = z.url().transform((v) => v.replace(/\/+$/, ''))

/** Todas as variáveis aceitas pela API. Se algo estiver errado, ela não sobe. */
const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: int(3333),
    /** Endereço público da API: vai nos links de e-mail, no webhook e no retorno do pagamento. */
    PUBLIC_URL: url,
    /** Site (loja web). Usado como origem permitida no CORS e retorno do checkout web. */
    WEB_URL: optional(url),
    /** Esquema do deep link do app (app.json → expo.scheme). */
    APP_SCHEME: z
      .string()
      .regex(/^[a-z][a-z0-9+.-]*$/)
      .default('nutrilorena'),
    /** Origens extras do CORS, separadas por vírgula. */
    CORS_ORIGINS: z.string().default(''),
    /** Quantos proxies confiáveis existem na frente da API (0 = nenhum). */
    TRUST_PROXY_HOPS: int(0, 0),
    SWAGGER_ENABLED: flag(false),

    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'deve começar com postgresql://'),
    /** Conexões por instância. Em serverless (Vercel) use 1 a 3, com o pooler de transações do Supabase. */
    DB_POOL_MAX: int(10),

    JWT_ACCESS_SECRET: z.string().min(32, 'use ao menos 32 caracteres aleatórios'),
    ACCESS_TOKEN_TTL_SECONDS: int(900),
    REFRESH_TOKEN_TTL_DAYS: int(30),
    /** Tolerância para o app que perdeu a resposta da renovação ou renovou duas vezes ao mesmo tempo. */
    REFRESH_REUSE_GRACE_SECONDS: int(10, 0),
    SESSION_MAX_DAYS: int(180),
    /** Client IDs autorizados a enviar ID tokens do Google, separados por vírgula. */
    GOOGLE_OAUTH_CLIENT_IDS: optional(z.string()),

    SMTP_HOST: optional(z.string()),
    SMTP_PORT: int(587),
    SMTP_SECURE: flag(false),
    SMTP_USER: optional(z.string()),
    SMTP_PASSWORD: optional(z.string()),
    MAIL_FROM: z.string().default('Nutri Lorena Mendes <nao-responda@localhost>'),
    /** Envio pela API HTTP do Resend. Quando definida, tem prioridade sobre o SMTP. */
    RESEND_API_KEY: optional(z.string().startsWith('re_', 'deve começar com re_')),
    RESEND_API_URL: z.preprocess(emptyToUndefined, url.default('https://api.resend.com')),

    MP_API_URL: z.preprocess(emptyToUndefined, url.default('https://api.mercadopago.com')),
    MP_ACCESS_TOKEN: optional(z.string()),
    MP_WEBHOOK_SECRET: optional(z.string()),
    MP_ENVIRONMENT: z.preprocess(emptyToUndefined, z.enum(['test', 'production']).default('test')),

    STORAGE_DIR: z.string().default('./storage'),
    /** Supabase Storage no lugar do disco (obrigatório na Vercel, onde o disco é temporário). */
    SUPABASE_URL: optional(url),
    SUPABASE_SERVICE_ROLE_KEY: optional(z.string().min(20)),
    SUPABASE_PDF_BUCKET: z.preprocess(emptyToUndefined, z.string().default('pdfs')),
    SUPABASE_MEDIA_BUCKET: z.preprocess(emptyToUndefined, z.string().default('media')),
    DOWNLOAD_LINK_TTL_DAYS: int(7),
    /** Tarefas agendadas dentro do processo. Na Vercel vêm desligadas: quem chama é o Vercel Cron. */
    JOBS_ENABLED: flag(true),
    /** Segredo que o Vercel Cron envia em "Authorization: Bearer". Sem ele, as rotas de tarefa ficam fechadas. */
    CRON_SECRET: optional(z.string().min(16, 'use ao menos 16 caracteres aleatórios')),
    /** Definida pela própria Vercel. */
    VERCEL: optional(z.string()),
    /** Limites de requisição. Só pode ser desligado fora de produção. */
    THROTTLE_ENABLED: flag(true),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return
    const fail = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message })
    if (!env.PUBLIC_URL.startsWith('https://')) fail('PUBLIC_URL', 'em produção precisa ser https')
    if (!env.SMTP_HOST && !env.RESEND_API_KEY) fail('SMTP_HOST', 'obrigatório em produção, ou RESEND_API_KEY (confirmação de conta e entrega do PDF)')
    if (!env.MP_ACCESS_TOKEN) fail('MP_ACCESS_TOKEN', 'obrigatório em produção')
    if (!env.MP_WEBHOOK_SECRET) fail('MP_WEBHOOK_SECRET', 'obrigatório em produção')
    if (!env.THROTTLE_ENABLED) fail('THROTTLE_ENABLED', 'não pode ser desligado em produção')
    if (env.VERCEL && !(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY)) {
      fail('SUPABASE_URL', 'na Vercel o disco é temporário: configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY')
    }
    if (env.VERCEL && !env.CRON_SECRET) fail('CRON_SECRET', 'obrigatório na Vercel (tarefas automáticas)')
  })

export type EnvValues = z.infer<typeof schema>

export function parseEnv(source: NodeJS.ProcessEnv): EnvValues {
  // Na Vercel não há processo sempre ligado: as tarefas vêm do Vercel Cron, não do agendador interno.
  const input = source.VERCEL && !source.JOBS_ENABLED ? { ...source, JOBS_ENABLED: 'false' } : source
  const result = schema.safeParse(input)
  if (result.success) return result.data
  // Nunca imprime os valores, só o nome da variável e o motivo.
  const lines = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`)
  throw new Error(`Variáveis de ambiente inválidas:\n${lines.join('\n')}`)
}

/** Token de injeção + tipo da configuração validada: `constructor(private env: Env)`. */
export class Env {
  constructor(values: EnvValues) {
    Object.assign(this, values)
  }
}
export interface Env extends EnvValues {}
