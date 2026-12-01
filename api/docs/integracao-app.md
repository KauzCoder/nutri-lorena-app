# Integração com o app (`../web`)

O app usa esta API por padrão, para dados **e** login.

```ini
# web/.env
EXPO_PUBLIC_API_MODE=nest
EXPO_PUBLIC_API_URL=http://localhost:3333
```

| Onde o app roda     | `EXPO_PUBLIC_API_URL`          |
| ------------------- | ------------------------------ |
| Navegador, iOS Simulator | `http://localhost:3333`   |
| Emulador Android    | `http://10.0.2.2:3333`         |
| Aparelho físico     | `http://IP-DA-MAQUINA:3333` (ajuste também `PUBLIC_URL` da API) |

## Login

| Arquivo                           | Papel                                                              |
| --------------------------------- | ------------------------------------------------------------------ |
| `src/auth/contract.ts`            | O que o app precisa de um login                                    |
| `src/auth/api-auth.ts`            | Login por esta API                                                 |
| `src/auth/session.ts`             | Tokens e renovação automática (sem dependência do React Native)    |
| `src/auth/storage.ts`             | Keychain/Keystore; armazenamento local no navegador                |
| `src/api/request.ts`              | Chamada HTTP com limite de 20 s                                    |
| `src/api/http.ts`                 | Rotas públicas sem token; rotas com login via `session.authorized` |
| `src/auth/supabase-auth.ts`       | Login antigo, só no modo `supabase`                                |

Comportamento da sessão:

1. Renova 30 s antes de o access token vencer, ou ao receber 401 (e repete a chamada uma vez).
2. Chamadas simultâneas esperam uma única renovação.
3. Só um 401 do `/auth/refresh` desloga. Falta de internet ou erro do servidor, não.
4. Sair ou trocar de conta durante uma renovação descarta o resultado e limpa o cache da conta anterior.
5. Ao tentar entrar sem confirmar o e-mail, a tela oferece reenviar o link.

## Modo antigo

`EXPO_PUBLIC_API_MODE=supabase` volta dados e login ao Supabase. Quando não for mais preciso, remova
`src/auth/supabase-auth.ts`, `src/api/supabase.ts`, `src/lib/supabase.ts` e o pacote `@supabase/supabase-js`.

## Limites conhecidos

- Contas, conteúdo e pedidos foram [migrados uma vez](migracao-supabase.md); o que mudar no Supabase depois não aparece aqui.
- O atalho "Abrir painel da loja (site)" ainda abre o painel antigo, que edita o **Supabase**. Nesta API, a
  administração é pelas rotas `/admin` (Swagger).
- Sem login com Google no modo `nest` (o botão some).
- O retorno do pagamento usa `nutrilorena://`, que existe no app instalado, não no Expo Go.
