# Docker, variáveis e produção

## Serviços

| Serviço | Imagem               | Porta no host          | Volume         |
| ------- | -------------------- | ---------------------- | -------------- |
| `db`    | `postgres:17-alpine` | `127.0.0.1:5434`       | `db-data`      |
| `api`   | `Dockerfile`         | `3333`                 | `storage-data` |

A API espera o banco ficar saudável, aplica as migrações e sobe. Roda como usuário `node`, sistema de arquivos
somente leitura (exceto o volume e `/tmp`), sem capabilities. Os dois têm healthcheck.

O projeto se chama `nutri-lorena-app` no Docker, para não conflitar com o `nutri-lorena` da outra plataforma.

Se o build falhar com `UNABLE_TO_VERIFY_LEAF_SIGNATURE` (rede com certificado próprio), veja o topo de `docker-compose.ca.yml`.

## Variáveis (`.env`)

A API valida tudo ao subir e para com uma mensagem clara se algo faltar (sem imprimir valores).

| Variável                      | Padrão        | Para quê                                                        |
| ----------------------------- | ------------- | --------------------------------------------------------------- |
| `NODE_ENV`                    | `development` | Em `production`, exige https, SMTP e Mercado Pago               |
| `API_PORT` / `PORT`           | `3333`        | Porta no host (Docker) / porta fora do Docker                   |
| `PUBLIC_URL`                  | —             | Endereço público: links de e-mail, webhook e retorno            |
| `WEB_URL`                     | —             | Site: CORS e retorno do checkout web                            |
| `APP_SCHEME`                  | `nutrilorena` | Deep link do app                                                |
| `CORS_ORIGINS`                | vazio         | Origens extras, por vírgula                                     |
| `TRUST_PROXY_HOPS`            | `0`           | Proxies na frente. Errado aqui = limite por IP errado           |
| `SWAGGER_ENABLED`             | `false`       | Publica `/docs` (o `.env.example` liga)                         |
| `POSTGRES_*`                  | —             | Usuário, senha, banco e porta publicada                         |
| `DATABASE_URL`                | —             | Conexão fora do Docker                                          |
| `JWT_ACCESS_SECRET`           | —             | 32+ caracteres. Trocar invalida os access tokens em uso         |
| `ACCESS_TOKEN_TTL_SECONDS`    | `900`         | Validade do access token                                        |
| `REFRESH_TOKEN_TTL_DAYS`      | `30`          | Validade do refresh token sem uso                               |
| `REFRESH_REUSE_GRACE_SECONDS` | `10`          | Tolerância de reuso                                             |
| `SESSION_MAX_DAYS`            | `180`         | Limite absoluto da sessão                                       |
| `SMTP_*`, `MAIL_FROM`         | —             | E-mail                                                          |
| `MP_*`                        | —             | [Mercado Pago](pagamento-e-entrega.md)                          |
| `STORAGE_DIR`                 | `./storage`   | Arquivos fora do Docker                                         |
| `DOWNLOAD_LINK_TTL_DAYS`      | `7`           | Validade do link do PDF                                         |

A senha do Postgres só é aplicada na criação do volume. Trocá-la depois exige `ALTER USER` no banco.

## Checklist de produção

- [ ] `NODE_ENV=production`, `SWAGGER_ENABLED=false`, segredos novos
- [ ] Proxy com HTTPS na frente (Caddy, Nginx, Traefik), porta 3333 fechada para fora e `TRUST_PROXY_HOPS=1`
- [ ] `PUBLIC_URL` https e webhook cadastrado no Mercado Pago
- [ ] SMTP com SPF, DKIM e DMARC no domínio
- [ ] Limite de upload do proxy de pelo menos 60 MB
- [ ] Backup diário do banco **e** do volume `storage-data`
- [ ] Compra de teste completa, incluindo reembolso
