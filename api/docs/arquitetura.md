# Arquitetura

```mermaid
flowchart LR
  App[App Expo] -->|HTTPS + Bearer| API[API NestJS]
  Email[Link do e-mail] --> API
  MP[Mercado Pago] -->|webhook assinado| API
  API -->|preferência e consulta| MP
  API --> DB[(PostgreSQL)]
  API --> Disk[(Volume: media e pdf)]
  API --> SMTP[SMTP]
```

## Caminho de uma requisição

1. `helmet` (cabeçalhos de segurança) e CORS.
2. `ThrottlerGuard` — limite por IP (120/min; menor nas rotas sensíveis).
3. `JwtAuthGuard` — exige login, exceto em `@Public()`.
4. `RolesGuard` — aplica `@Roles('admin')`.
5. `ValidationPipe` — valida o DTO, recusa campos desconhecidos, mensagens em português.
6. Controller → service → Prisma.
7. `ApiExceptionFilter` — erro único `{ statusCode, message, error }`, sem detalhes internos.

## Pastas

| Pasta          | Conteúdo                                                                    |
| -------------- | --------------------------------------------------------------------------- |
| `src/auth`     | Cadastro, login, sessões, refresh token, guards, páginas dos links de e-mail |
| `src/posts`    | Blog público e administração                                                |
| `src/catalog`  | E-books, kit e configurações da loja                                        |
| `src/orders`   | Checkout, pedidos, webhook e retorno do pagamento                           |
| `src/payments` | Cliente do Mercado Pago, assinatura do webhook, resumo dos pagamentos       |
| `src/delivery` | Minhas compras, envio do PDF, reenvio, download                             |
| `src/media`    | Upload e leitura de imagens                                                 |
| `src/storage`  | Arquivos em disco (público e privado)                                       |
| `src/mail`     | SMTP                                                                        |
| `src/jobs`     | Tarefas agendadas                                                           |
| `src/config`   | Variáveis de ambiente validadas na subida                                   |
| `src/common`   | Validação, erros, datas, criptografia, campos reutilizados                  |
| `src/cli`      | Criar administradora, conteúdo de demonstração, exportar OpenAPI            |
| `prisma`       | Schema e migrações                                                          |
| `test`         | `unit` (regras) e `e2e` (API real + Postgres + Mercado Pago simulado)       |

## Tarefas agendadas

| Quando       | O quê                                                            |
| ------------ | ---------------------------------------------------------------- |
| 1 min        | Tenta de novo os PDFs não entregues (até 6 vezes, espera crescente) |
| 10 min       | Confere pedidos pendentes (cobre webhook perdido)                |
| 4h (UTC)     | Apaga sessões, tokens e links vencidos                           |

O envio usa trava no banco, então rodar mais de uma cópia da API não duplica e-mails.
O limite de requisições fica em memória: com várias cópias, cada uma conta separado.

## Convenções

- Toda rota nasce protegida; `@Public()` é exceção e precisa entrar na lista de `test/e2e/access.test.mjs`, senão o teste falha.
- Preço e permissão são sempre decididos no servidor.
- Registro de outra pessoa responde 404, não 403.
- Sem prefixo global: os caminhos são os de `src/api/contract.ts` do app.
