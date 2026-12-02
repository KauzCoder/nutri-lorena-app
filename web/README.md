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

## APK para entregar ao professor (EAS Build)

O perfil `preview` de `eas.json` gera um APK instalável, com o JavaScript
embutido, sem Expo Go e sem precisar manter `expo start` aberto.
Os recursos da API continuam exigindo internet e o servidor publicado.

Execute os comandos dentro de `web/`:

```powershell
npx --yes eas-cli@latest login
npx --yes eas-cli@latest init
npx --yes eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_API_URL --value https://SUA-API-PUBLICA --visibility plaintext
npx --yes eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_WEB_URL --value https://nutrilorenamendes.com.br --visibility plaintext
npm run typecheck
npm run build:apk
```

Substitua `https://SUA-API-PUBLICA` pela URL real da API publicada antes de executar.
Se a variável já existir no EAS, atualize-a com `eas env:update`.
O `.env` local é ignorado pelo Git e não configura o ambiente remoto do EAS.
O build valida a URL para evitar entregar um APK apontando para localhost ou IP privado.
Variáveis `EXPO_PUBLIC_*` ficam visíveis no APK: use apenas valores públicos.

No primeiro build, aceite gerar uma nova Android Keystore se ainda não houver
uma chave do projeto. O EAS guarda a chave para assinar os próximos builds.
O `eas init` vincula a conta Expo e grava o identificador do projeto em `app.json`;
preserve essa alteração para os próximos builds.

Ao concluir, abra o link fornecido pelo EAS e baixe o `.apk`. Envie o arquivo
ao professor, que deve permitir a instalação de apps dessa origem no Android.
Antes da entrega, instale em um aparelho e confira catálogo, login e compras
com a API pública. Não use pagamentos reais para testar.

Se ativar login Google, configure também os IDs públicos no ambiente `preview`
e o cliente Android com o pacote `br.com.nutrilorenamendes.app` e a impressão
SHA-1 da chave usada pelo EAS. A API deve permitir o mesmo client ID.

O perfil `production` gera AAB para a Play Store; para entregar um arquivo
instalável diretamente, use sempre `preview`.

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
