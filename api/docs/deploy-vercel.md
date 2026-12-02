# Deploy na Vercel

A API roda na Vercel como função (NestJS, Fluid compute), com o banco e os arquivos no Supabase. A Vercel encontra
a aplicação por `src/app.ts`, aplica as migrações no build (`vercel-build`) e chama as tarefas automáticas pelo
Vercel Cron ([`vercel.json`](../vercel.json)).

## O que muda em relação a um servidor comum

| Assunto            | Na Vercel                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------- |
| PDFs e imagens     | Supabase Storage: bucket `pdfs` (privado) e `media` (público), já criados                   |
| Download do PDF    | A API confere o link do e-mail e redireciona para um endereço assinado (2 min)              |
| Envio de PDF       | Até ~4,5 MB por `PUT /admin/ebooks/{id}/pdf`; maiores pelo envio direto (abaixo)            |
| E-mails pós-resposta | Mantidos vivos com `waitUntil`                                                            |
| Tarefas            | Vercel Cron em `/internal/cron/*`, protegido por `CRON_SECRET` (agendador interno desligado) |
| Banco              | Pooler de transações (porta 6543) com pool pequeno; migrações pelo modo sessão (5432)      |

## Configurar o projeto

1. Vercel → **Add New → Project** → importe `nutri-lorena-app`.
2. **Root Directory:** `api`. **Framework Preset:** NestJS (detectado sozinho). Build Command: deixe o padrão
   (a Vercel usa o script `vercel-build`).
3. **Environment Variables** (marque só **Production**, para deploys de teste não migrarem o banco de produção):

   | Variável                    | Valor                                                                                  |
   | --------------------------- | -------------------------------------------------------------------------------------- |
   | `NODE_ENV`                  | `production`                                                                           |
   | `NODE_OPTIONS`              | `--experimental-require-module` (dependências CommonJS com NestJS 12 ESM)                |
   | `DATABASE_URL`              | URL do pooler **porta 6543** + `?sslmode=require&uselibpqcompat=true`                  |
   | `DIRECT_URL`                | Mesma URL na **porta 5432** + `?sslmode=require&uselibpqcompat=true` (migrações)       |
   | `DB_POOL_MAX`               | `2`                                                                                    |
   | `JWT_ACCESS_SECRET`         | 48+ caracteres aleatórios (`node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`) |
   | `PUBLIC_URL`                | `https://SEU-PROJETO.vercel.app` (ou o domínio próprio)                                 |
   | `WEB_URL`                   | Endereço do site                                                                       |
   | `TRUST_PROXY_HOPS`          | `1`                                                                                    |
   | `SUPABASE_URL`              | `https://dpvjzeqwnimyjdcxkiiq.supabase.co`                                             |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API Keys → `service_role` (secreta)                      |
   | `CRON_SECRET`               | 32+ caracteres aleatórios                                                              |
   | `RESEND_API_KEY`            | Chave `re_…`                                                                           |
   | `MAIL_FROM`                 | `Nutri Lorena Mendes <nao-responda@mail.nutrilorenamendes.com.br>`                     |
   | `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `MP_ENVIRONMENT` | Mercado Pago (`test` até ir para valer)                  |
   | `GOOGLE_OAUTH_CLIENT_IDS`   | Se usar o login com Google                                                             |

4. **Deploy**. Pronto quando `https://SEU-PROJETO.vercel.app/health` responder `{"status":"ok"}`.

Se faltar `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` ou `CRON_SECRET`, a API recusa subir e o log diz qual falta.

## Depois do deploy

- **Mercado Pago:** webhook em `https://SEU-PROJETO.vercel.app/webhooks/mercadopago` (evento Pagamentos).
- **App:** `EXPO_PUBLIC_API_URL=https://SEU-PROJETO.vercel.app` em `web/.env`.
- **Tarefas:** no plano Hobby o Cron roda uma vez por dia (horários em `vercel.json`). A entrega do PDF sai logo após o
  pagamento e o webhook confirma o pedido; o Cron só cobre falhas. No plano Pro dá para aumentar a frequência
  (ex.: `*/10 * * * *`).

## Enviar um PDF grande (envio direto)

Logada como admin (`ACCESS` = access token):

```bash
# 1. Peça o endereço de envio
curl -X POST https://SEU-PROJETO.vercel.app/admin/ebooks/ID_DO_EBOOK/pdf/upload-url -H "Authorization: Bearer $ACCESS"
# → { "path": "pdf/....pdf", "uploadUrl": "https://....supabase.co/storage/v1/object/upload/sign/..." }

# 2. Envie o arquivo direto para o Supabase
curl -X PUT "UPLOAD_URL" -H "Content-Type: application/pdf" --data-binary @meu-ebook.pdf

# 3. Confirme (a API confere que é um PDF e liga ao e-book)
curl -X POST https://SEU-PROJETO.vercel.app/admin/ebooks/ID_DO_EBOOK/pdf/confirm \
  -H "Authorization: Bearer $ACCESS" -H "Content-Type: application/json" -d '{"path":"pdf/....pdf"}'
```

Depois, ative o e-book (`PATCH /admin/ebooks/ID_DO_EBOOK` com `{"active": true}`) se ainda não estiver à venda.
