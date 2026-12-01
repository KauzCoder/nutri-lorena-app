# Migração do Supabase

```sh
# 1. Rode scripts/export-supabase.sql no banco de origem (só leitura) e salve o objeto "export"
#    em import/supabase.json. A pasta fica fora do git e da imagem: tem dados pessoais.
# 2. Simule e confira as contagens
npm run build
npm run import:supabase -- import/supabase.json
# 3. Grave
npm run import:supabase -- import/supabase.json --apply
```

Roda fora do Docker, usando `DATABASE_URL` do `.env`. Apague o JSON depois de conferir.

## Regras

| Assunto       | O que acontece                                                                        |
| ------------- | ------------------------------------------------------------------------------------- |
| Transação     | Tudo ou nada. Conflito de slug ou e-mail, ou referência quebrada, desfaz tudo          |
| Repetição     | Linha com o mesmo ID é mantida como está na API; só entra o que é novo                 |
| Configuração  | Só preenche se ainda for a inicial                                                     |
| **Papéis**    | **Não são importados**: acesso de administradora é sempre concedido manualmente         |
| **Senhas**    | Não são importadas (inclusive contas Google): a pessoa usa "Esqueci minha senha"       |
| Pedidos       | IDs e preferência do Mercado Pago preservados                                          |
| Compras       | Importar nunca dispara e-mail; o reenvio manual funciona                               |
| Arquivos      | PDFs e imagens enviadas não entram no JSON: envie pelo Swagger                         |
| E-book sem PDF | Aparece na loja, mas não pode ser comprado; o kit fica fechado até todos terem PDF    |

Links antigos de download (`delivery_tokens`) não são importados: um reenvio gera um novo.

## Dar acesso de administradora

Depois de confirmar de quem é a conta:

```sh
docker compose exec -e ADMIN_EMAIL=pessoa@exemplo.com api npm run admin:create
```

## Histórico

A importação de 01/12/2026 foi comparada por hash, campo a campo, com a origem. O que mudar no Supabase depois dela
precisa de nova importação.
