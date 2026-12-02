# Deploy no Render

A API roda no Render a partir do `Dockerfile`, com o banco no Supabase e os arquivos (PDFs e imagens) num disco
persistente do Render. A configuração está em [`render.yaml`](../../render.yaml), na raiz do repositório.

## Antes de começar

- Código no GitHub (o Render faz o deploy a partir do repositório).
- Banco do Supabase com as migrações aplicadas. O contêiner também roda `prisma migrate deploy` a cada deploy.
- Plano **Starter** no Render: o gratuito não tem disco, e os PDFs sumiriam a cada deploy ou reinício.

## Passo a passo

1. Render → **New → Blueprint** → conecte o GitHub e escolha este repositório e a branch que vai para produção.
2. O Render lê o `render.yaml` e pede os valores marcados com `sync: false`:

   | Variável            | Valor                                                                                     |
   | ------------------- | ----------------------------------------------------------------------------------------- |
   | `DATABASE_URL`      | URL do Supabase (pooler, porta 5432) terminando em `?sslmode=require&uselibpqcompat=true` |
   | `PUBLIC_URL`        | `https://nutri-lorena-api.onrender.com` (o endereço que o Render mostra para o serviço)    |
   | `WEB_URL`           | Endereço do site, ex.: `https://nutrilorenamendes.com.br`                                  |
   | `CORS_ORIGINS`      | Origens extras do navegador, separadas por vírgula (pode ficar vazio)                     |
   | `RESEND_API_KEY`    | Chave `re_…` do Resend                                                                    |
   | `MP_ACCESS_TOKEN`   | Access Token do Mercado Pago (de teste até ir para valer)                                 |
   | `MP_WEBHOOK_SECRET` | Assinatura secreta do webhook no painel do Mercado Pago                                   |

   `JWT_ACCESS_SECRET` é gerado pelo próprio Render. O `PORT` também é definido por ele.
3. **Apply**. O primeiro build leva alguns minutos. Pronto quando `https://SEU-SERVICO.onrender.com/health`
   responder `{"status":"ok"}`.
4. Se o endereço final for diferente do que você colocou em `PUBLIC_URL`, corrija a variável no painel
   (Environment) e faça **Manual Deploy**. Ele vai nos links dos e-mails e no retorno do pagamento.

## Depois do deploy

- **Mercado Pago:** em *Suas integrações → Webhooks*, cadastre `https://SEU-SERVICO.onrender.com/webhooks/mercadopago`
  (evento Pagamentos). Com `PUBLIC_URL` em https, o retorno automático ao app também passa a funcionar.
- **App:** em `web/.env`, `EXPO_PUBLIC_API_URL=https://SEU-SERVICO.onrender.com` e reinicie o Expo.
- **PDFs dos e-books:** envie cada um em `PUT /admin/ebooks/{id}/pdf`, logada como admin. Para usar a interface do
  Swagger, ligue `SWAGGER_ENABLED=true` temporariamente e acesse `/docs`.
- **Teste o disco:** envie uma imagem (`POST /admin/media`) e abra o caminho devolvido. Se o deploy falhar com
  `EACCES` em `/data/storage`, o disco não está gravável para o usuário do contêiner.

## Custos (referência)

Web Service Starter + disco de 1 GB. O banco fica no Supabase, fora do Render.
