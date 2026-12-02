# Banco de dados

PostgreSQL 17. O modelo está em `prisma/schema.prisma`; o histórico, em `prisma/migrations`.

```mermaid
erDiagram
  users ||--o{ sessions : abre
  sessions ||--o{ refresh_tokens : renova
  users ||--o{ user_tokens : recebe
  users ||--o{ orders : faz
  orders ||--|{ order_items : cobre
  ebooks ||--o{ order_items : em
  users ||--o{ purchases : possui
  ebooks ||--o{ purchases : de
  orders ||--o{ purchases : libera
  purchases ||--o{ delivery_attempts : envia
  purchases ||--o{ download_links : gera
  purchases ||--o| ebook_reviews : avalia
  coupons ||--o{ orders : aplica
  coupons ||--o{ coupon_uses : reserva
  orders ||--o| coupon_uses : consome
```

| Tabela              | Guarda                                                                   |
| ------------------- | ------------------------------------------------------------------------ |
| `users`             | Clientes e administradoras. E-mail único e minúsculo (CHECK)             |
| `sessions`          | Um login em um aparelho                                                  |
| `refresh_tokens`    | Hash de cada refresh token e quando foi trocado                          |
| `user_tokens`       | Hash dos links de confirmação e redefinição                              |
| `posts`             | Artigos                                                                  |
| `ebooks`            | Produtos. `pdf_path` é privado                                           |
| `store_settings`    | Linha única (`id = 1`): kit e e-mail de suporte                          |
| `orders`            | Pedido com subtotal, desconto, cupom e total congelados. `approved_at` preenchido = já foi pago um dia |
| `order_items`       | E-books que o pedido libera                                              |
| `purchases`         | E-book da cliente e estado da entrega. Único por cliente + e-book        |
| `ebook_reviews`     | Uma avaliação moderada por compra                                        |
| `coupons`           | Cupons ativos, validade, limite e usos aprovados                         |
| `coupon_uses`       | Reserva por pedido (60 min) e confirmação após pagamento                 |
| `delivery_attempts` | Cada envio; `kind = resend` conta no limite diário                       |
| `download_links`    | Hash do link de download e contagem                                      |

`store_settings`, `posts`, `ebooks`, `orders`, `purchases` e `delivery_attempts` usam os mesmos nomes de coluna que o
app lia no Supabase ([migração](migracao-supabase.md)).

## Mudar o modelo

1. Edite `schema.prisma`.
2. `npm run db:migrate -- --name descricao_curta`
3. Confira o SQL e versione. Em produção, o container aplica ao subir.

## Backup

Banco e arquivos precisam ser copiados juntos:

```sh
docker compose exec -T db sh -c 'pg_dump -U $POSTGRES_USER -Fc $POSTGRES_DB' > backup.dump
docker compose cp api:/data/storage ./backup-storage
```
