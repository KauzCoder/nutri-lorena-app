# Nutri Lorena Mendes — app (React Native + Expo)

Port do site feito no Lovable (TanStack Start + Lovable Cloud/Supabase) para React Native,
usando a API **NestJS** da pasta `../api`.

## Como rodar

```bash
npm install
npx expo install --fix      # alinha as versões dos pacotes nativos com o SDK do Expo
cp .env.example .env        # com a API rodando (../api), o padrão já funciona no navegador e no iOS Simulator
npm run typecheck
npx expo start              # abra no Expo Go ou num emulador
```

Copie as 8 fotos de `src/assets/*.jpg` do projeto Lovable para `assets/images/` (as que estão lá são provisórias).

## Estrutura

```
app/                      telas (Expo Router, roteamento por arquivo)
  (tabs)/index.tsx        Blog
  (tabs)/ebooks.tsx       Loja de e-books
  (tabs)/conta.tsx        Minhas compras
  blog/[slug].tsx         Artigo
  ebooks/[slug].tsx       Página do e-book
  auth.tsx                Entrar / criar conta
  checkout/retorno.tsx    Status do pagamento
src/auth/                 login: API NestJS (padrão) ou Supabase, sessão e renovação do token
src/api/                  camada de dados
  contract.ts             interface NutriApi = rotas da API
  dto.ts                  formato dos dados (JSON camelCase)
  supabase.ts             modo antigo (lê direto do Supabase)
  http.ts                 implementação para o NestJS
src/hooks/queries.ts      React Query (cache, puxar para atualizar, polling do pedido)
src/components/           UI base + componentes portados do site
src/theme/tokens.ts       cores, fontes, raios e sombras do styles.css
```

## API e login

O padrão é `EXPO_PUBLIC_API_MODE=nest`: dados e login pela API. O token é renovado sozinho e guardado no
Keychain/Keystore. Detalhes, endereços para emulador e aparelho físico e limites conhecidos:
[../api/docs/integracao-app.md](../api/docs/integracao-app.md).

`expo-secure-store` é um módulo nativo: funciona no Expo Go, mas um build próprio precisa ser refeito.

No modo NestJS, a página do e-book aceita cupom no checkout e exibe avaliações aprovadas. Compras pagas podem ser avaliadas na área do cliente; a publicação depende da moderação administrativa.

## O que ainda depende do site (modo `supabase`)

Comprar, reenviar o PDF e confirmar recebimento usam segredos (token do Mercado Pago, service role),
então nesse modo o app abre a página correspondente do site. O painel admin também continua no site.

## Login com Google

No modo `nest`, configure `EXPO_PUBLIC_GOOGLE_AUTH=1` e os client IDs de web, iOS e Android no `.env` do app; a API precisa permitir esses mesmos IDs em `GOOGLE_OAUTH_CLIENT_IDS`. O servidor verifica o token e cria a sessão normal da API, sem depender do Supabase. No modo `supabase`, o fluxo Google existente continua sendo controlado pelo Supabase.
