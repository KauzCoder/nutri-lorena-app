# API — Nutri Lorena Mendes

API do aplicativo (`../web`): blog, loja de e-books, pagamento pelo Mercado Pago e entrega do PDF por e-mail.
NestJS 12 + Prisma 7 + PostgreSQL 17. O Docker roda **apenas a API e o banco**.

## Começar

Requisitos: Node.js 24 e Docker Desktop.

```sh
npm install
npm run env:setup              # cria o .env com segredos aleatórios
docker compose up -d --build   # banco + API (as migrações rodam sozinhas)
```

| O quê                 | Endereço                        |
| --------------------- | ------------------------------- |
| API                   | http://localhost:3333           |
| Swagger               | http://localhost:3333/docs      |
| OpenAPI (JSON)        | http://localhost:3333/docs-json |
| Saúde da API e banco  | http://localhost:3333/health    |
| PostgreSQL            | localhost:5434 (só nesta máquina) |

Criar a administradora (senha de 12+ caracteres; se a conta já existir, ela só é promovida):

```sh
docker compose exec -e ADMIN_EMAIL=voce@exemplo.com -e ADMIN_NAME="Seu nome" -e ADMIN_PASSWORD="..." api npm run admin:create
```

Conteúdo de demonstração, opcional e bloqueado em produção: `docker compose exec api npm run seed:demo`.

Sem SMTP configurado (só em desenvolvimento), os e-mails aparecem em `docker compose logs -f api`.

## Desenvolvimento com recarga automática

```sh
docker compose up -d db
npm run db:deploy
npm run dev
```

Pare o container da API antes (`docker compose stop api`), pois os dois usam a porta 3333.

## Comandos

| Comando                | Para quê                                                        |
| ---------------------- | --------------------------------------------------------------- |
| `npm run dev`          | Compila e reinicia a cada alteração                             |
| `npm test`             | Regras puras (sem banco)                                        |
| `npm run test:e2e`     | API completa contra o banco descartável `nutri_test`            |
| `npm run db:migrate`   | Cria uma migração a partir do `schema.prisma`                   |
| `npm run db:studio`    | Navegar no banco                                                |
| `npm run docs:export`  | Atualiza `docs/openapi.json`                                    |

`docker compose down` mantém os dados. `docker compose down -v` **apaga** banco, imagens e PDFs.

## Documentação

- [Arquitetura e estrutura](docs/arquitetura.md)
- [Autenticação, guards e refresh token](docs/autenticacao.md)
- [Rotas](docs/rotas.md) · [openapi.json](docs/openapi.json)
- [Banco de dados](docs/banco-de-dados.md)
- [Pagamento e entrega](docs/pagamento-e-entrega.md)
- [Migração do Supabase](docs/migracao-supabase.md)
- [Docker, variáveis e produção](docs/docker-e-producao.md)
- [Integração com o app](docs/integracao-app.md)
