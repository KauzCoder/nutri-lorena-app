# Pagamento e entrega

```mermaid
sequenceDiagram
  participant A as App
  participant B as API
  participant M as Mercado Pago
  A->>B: POST /checkout { kind, slug }
  B->>M: cria preferência (preço do servidor)
  B-->>A: { url, orderId }
  A->>M: cliente paga
  M->>B: POST /webhooks/mercadopago (assinado)
  B->>M: consulta o pagamento
  B->>B: confere valor e moeda, libera e-books
  B-->>A: e-mail com link do PDF
  M->>B: GET /checkout/return
  B-->>A: nutrilorena://checkout/retorno?pedido=…
  A->>B: POST /orders/:id/sync (até sair de pending)
```

## Regras

- O conteúdo do webhook nunca é usado como verdade: a API consulta o Mercado Pago.
- Só aprova com moeda BRL e valor igual ou maior ao total do pedido (após desconto). Divergência fica no log como erro.
- O preço original, desconto, código do cupom e total cobrado são congelados no pedido.
- Cupons percentuais ou fixos são calculados pela API; o desconto não pode zerar o pedido.
- Um cupom com limite de usos reserva uma vaga por 60 minutos junto com a validade da preferência do Mercado Pago. O contador só aumenta quando o pagamento é aprovado.
- Avaliações são únicas por compra e começam pendentes; só as aprovadas de compras não reembolsadas aparecem publicamente.
- Um pedido pode ter várias tentativas: aprovado vence, depois reembolso, depois pendente, depois a mais recente.
- Processar o mesmo pagamento várias vezes, ou em paralelo, não duplica compra nem e-mail (pedido travado na transação).
- Quem já tem o e-book recebe 409. O kit é recusado se a cliente já tiver todos ou se algum e-book da loja estiver sem PDF.
- Reembolso ou contestação: pedido `cancelled`, e-book sai da biblioteca e os links param. Se outro pedido pago cobre o mesmo e-book, o acesso fica.
- Dois pagamentos no mesmo pedido: o acesso só sai quando todos forem reembolsados. Um pagamento novo depois do reembolso libera de novo.
- E-book só pode ser ativado e comprado com PDF (importados sem PDF aparecem na loja, mas não são vendidos); e-book vendido não pode ser excluído, só desativado.

## Entrega

| Estado      | Significado                                                |
| ----------- | ---------------------------------------------------------- |
| `pending`   | Pago, envio ainda não concluído                            |
| `sent`      | E-mail entregue ao servidor SMTP                           |
| `failed`    | Falhou; a API tenta de novo sozinha                        |
| `confirmed` | A cliente confirmou que recebeu                            |

O e-mail leva um **link** (7 dias por padrão), não o anexo. A cliente pode pedir 3 reenvios por e-book por dia, no
fuso de São Paulo; toda tentativa conta. A administradora reenvia sem limite.

## Configurar o Mercado Pago

1. Em *Suas integrações*, crie uma aplicação (Checkout Pro) e copie o **Access Token** para `MP_ACCESS_TOKEN`.
2. Em *Webhooks*, cadastre `https://SUA-API/webhooks/mercadopago`, evento **Pagamentos**, e copie a assinatura secreta para `MP_WEBHOOK_SECRET`.
3. `MP_ENVIRONMENT=test` com credenciais de teste; `production` com as reais.

Em `localhost` o Mercado Pago não chama o webhook nem volta sozinho ao app. O pedido ainda é confirmado pelo
`/orders/:id/sync` e pela conferência a cada 10 minutos.
