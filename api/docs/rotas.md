# Rotas

Campos, exemplos e erros de cada uma: [openapi.json](openapi.json) ou `/docs`.

| Método e caminho                  | Acesso  | Para quê                                  |
| --------------------------------- | ------- | ----------------------------------------- |
| **Autenticação**                  |         |                                           |
| `POST /auth/register`             | Pública | Criar conta                               |
| `POST /auth/verify-email`         | Pública | Confirmar e-mail                          |
| `POST /auth/resend-verification`  | Pública | Reenviar confirmação                      |
| `POST /auth/login`                | Pública | Entrar                                    |
| `POST /auth/refresh`              | Pública | Renovar tokens                            |
| `POST /auth/logout`               | Pública | Sair (pelo refresh token)                 |
| `POST /auth/forgot-password`      | Pública | Pedir nova senha                          |
| `POST /auth/reset-password`       | Pública | Definir nova senha                        |
| `GET /auth/me`                    | Login   | Dados da conta                            |
| `GET /auth/me/export`             | Login   | Exportar os próprios dados                |
| `DELETE /auth/me`                 | Login   | Excluir a própria conta                   |
| `POST /auth/change-password`      | Login   | Trocar senha                              |
| `GET /auth/sessions`              | Login   | Aparelhos conectados                      |
| `DELETE /auth/sessions/:id`       | Login   | Desconectar aparelho                      |
| `POST /auth/logout-all`           | Login   | Sair de todos                             |
| **Blog e loja**                   |         |                                           |
| `GET /posts`, `GET /posts/:slug`  | Pública | Artigos publicados                        |
| `GET /catalog`                    | Pública | E-books e configurações                   |
| `GET /media/*`                    | Pública | Imagens                                   |
| **Compra e entrega**              |         |                                           |
| `POST /checkout`                  | Login   | Iniciar compra                            |
| `GET /ebooks/:slug/reviews`       | Pública | Avaliações aprovadas do e-book            |
| `POST /purchases/:id/review`      | Login   | Avaliar uma compra paga (aguarda moderação)|
| `GET /checkout/return`            | Pública | Volta do pagamento para o app             |
| `POST /orders/:id/sync`           | Pública | Conferir pagamento                        |
| `POST /webhooks/mercadopago`      | Assinatura | Notificação de pagamento               |
| `GET /me/library`                 | Login   | Minhas compras                            |
| `POST /purchases/:id/resend`      | Login   | Reenviar PDF (3 por dia)                  |
| `POST /purchases/:id/confirm`     | Login   | Confirmar recebimento                     |
| `GET /downloads/:token`           | Link    | Baixar PDF                                |
| **Administração**                 |         |                                           |
| `GET POST /admin/posts`           | Admin   | Listar e criar artigos                    |
| `PATCH DELETE /admin/posts/:id`   | Admin   | Editar e excluir                          |
| `GET POST /admin/ebooks`          | Admin   | Listar e criar e-books                    |
| `PATCH DELETE /admin/ebooks/:id`  | Admin   | Editar, ativar e excluir                  |
| `PUT /admin/ebooks/:id/pdf`       | Admin   | Enviar o PDF                              |
| `GET PATCH /admin/settings`       | Admin   | Kit e suporte                             |
| `POST /admin/media`               | Admin   | Enviar imagem                             |
| `GET /admin/orders`               | Admin   | Pedidos                                   |
| `GET POST /admin/coupons`         | Admin   | Listar e criar cupons                     |
| `PATCH DELETE /admin/coupons/:id` | Admin   | Editar ou desativar cupom                 |
| `GET /admin/reviews`              | Admin   | Listar avaliações para moderação          |
| `PATCH /admin/reviews/:id`        | Admin   | Aprovar ou rejeitar uma avaliação         |
| `GET /admin/purchases`            | Admin   | Entregas                                  |
| `POST /admin/purchases/:id/resend`| Admin   | Reenviar PDF sem limite                   |
| **Sistema**                       |         |                                           |
| `GET /health`                     | Pública | Saúde da API e do banco                   |
