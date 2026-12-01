# Autenticação, guards e refresh token

## Tokens

|              | Access token                         | Refresh token                              |
| ------------ | ------------------------------------ | ------------------------------------------ |
| Formato      | JWT HS256 (`sub`, `sid`)             | 256 bits aleatórios, opaco                 |
| Validade     | 15 min                               | 30 dias, renovável até 180 dias de sessão  |
| Onde enviar  | `Authorization: Bearer …`            | Corpo de `/auth/refresh` e `/auth/logout`  |
| No banco     | Não é guardado                       | Só o SHA-256                               |
| Uso          | Várias vezes                         | Uma troca                                  |

## Fluxo

```mermaid
sequenceDiagram
  participant A as App
  participant B as API
  A->>B: POST /auth/login
  B-->>A: accessToken (15 min) + refreshToken R1
  A->>B: GET /me/library (Bearer)
  B-->>A: 200
  Note over A: access token vence
  A->>B: GET /me/library
  B-->>A: 401
  A->>B: POST /auth/refresh (R1)
  B-->>A: novo accessToken + R2 (R1 deixa de valer)
  A->>B: repete GET /me/library
```

### Reuso

Cada login é uma **sessão**, e todos os refresh tokens dela formam uma família. Se um token já trocado reaparece,
alguém pode ter uma cópia: a sessão inteira é encerrada, inclusive os access tokens.

Há 10 segundos de tolerância (`REFRESH_REUSE_GRACE_SECONDS`) para o app que perdeu a resposta por queda de rede ou
renovou duas vezes ao mesmo tempo. Com `0`, qualquer reuso encerra a sessão.

## Guards (todos globais, nesta ordem)

| Guard                         | O que faz                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------ |
| `ThrottlerGuard`              | Limite de requisições por IP → 429                                             |
| `JwtAuthGuard`                | Valida JWT **e** a sessão no banco → 401. Logout e troca de senha valem na hora |
| `RolesGuard`                  | `@Roles('admin')` → 403. O papel vem do banco, nunca do token                  |
| `MercadoPagoSignatureGuard`   | Só no webhook: HMAC de `x-signature` → 401                                      |

```ts
@Public()                                   // sem login
@Roles('admin')                             // só administradora
metodo(@CurrentUser() user: AuthUser) {}    // quem está logada
```

## Limites

| Rota                                                      | Limite      |
| --------------------------------------------------------- | ----------- |
| Geral                                                     | 120 por min |
| `login`, `verify-email`, `reset-password`, `change-password` | 10 por min  |
| `register`, `forgot-password`, `resend-verification`      | 5 a cada 5 min |
| `refresh`                                                 | 30 por min  |

## Contas

- Senha: 8 a 128 caracteres, Argon2id (19 MiB, 2 iterações).
- O login só funciona com e-mail confirmado (403 até lá, e só para quem acertou a senha).
- `forgot-password` e `resend-verification` respondem igual exista ou não a conta, e mandam no máximo 1 e-mail por minuto por conta.
- `register` informa quando o e-mail já tem conta, porque a tela do app depende disso.
- Links: confirmação vale 48 h, redefinição 1 h, uso único. Abrir o link não o consome; só o botão da página.
- Redefinir a senha encerra todas as sessões. Trocar a senha mantém a atual.

| Link do e-mail                  | Página                  |
| ------------------------------- | ----------------------- |
| `/conta/confirmar?token=`       | Confirmar cadastro      |
| `/conta/redefinir-senha?token=` | Criar nova senha        |

Login com Google não está implementado (no app ele vem desligado por padrão).
