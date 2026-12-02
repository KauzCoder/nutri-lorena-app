# Divisão da equipe

| Pessoa    | Frente                          | Pastas principais                                        |
| --------- | ------------------------------- | -------------------------------------------------------- |
| **Maria** | App da cliente                  | `web/app/(tabs)`, `web/app/perfil`, `web/src/components` |
| **Jean**  | API                             | `api/src`, `api/prisma`                                  |
| **Ryan**  | Painel da administradora no app | `web/app/admin`, `web/src/admin`                         |
| **Neto**  | Infra, pagamento e qualidade    | `.github`, Docker, builds, testes do `web`               |

Prioridade: **P1** antes de lançar, **P2** logo depois, **P3** melhoria.

## Maria — App da cliente

| #  | P  | Tarefa                                        | Pronto quando                                                                 |
| -- | -- | --------------------------------------------- | ----------------------------------------------------------------------------- |
| M1 | P1 | Avisar "Em breve" em e-book e kit sem PDF      | O botão Comprar não aparece para produto indisponível (usa J1)                 |
| M2 | P1 | Tela de perfil                                | Troca a senha, lista e desconecta aparelhos (rotas `/auth` já existem)         |
| M3 | P1 | Excluir minha conta                           | Pede confirmação, exclui e volta ao login (usa J2)                             |
| M4 | P1 | Trocar os depoimentos provisórios             | Nenhum texto inventado em `ebooks.tsx`; esconder a seção até haver reais       |
| M5 | P2 | Acessibilidade                                | Compra completa com TalkBack e VoiceOver, contraste AA, fonte ampliada         |
| M6 | P2 | Uso sem internet                              | Último catálogo e artigos abrem offline, com aviso                             |
| M7 | P3 | Lista de e-books salvos                       | Aba ou seção própria; hoje só há o botão Salvar                                |

## Jean — API

| #  | P  | Tarefa                                        | Pronto quando                                                                 |
| -- | -- | --------------------------------------------- | ----------------------------------------------------------------------------- |
| J1 | P1 | `available` no catálogo                       | Cada e-book e o kit informam se podem ser comprados                            |
| J2 | P1 | Excluir conta e exportar dados (LGPD)         | Exclui ou anonimiza, mantendo o registro fiscal dos pedidos; testado           |
| J3 | P1 | Impedir duas compras pendentes iguais         | Segundo checkout reaproveita o pedido pendente                                 |
| J4 | P2 | Login com Google                              | Vincula só a e-mail verificado; some a dependência do Supabase                 |
| J5 | P2 | Avaliações de e-books                         | Só quem comprou avalia; administradora aprova (libera os depoimentos de M4)    |
| J6 | P2 | Cupons de desconto                            | Validade, limite de uso e valor calculado só no servidor                       |
| J7 | P3 | Paginação de artigos e limite compartilhado   | Lista paginada; limite de requisições funciona com mais de uma cópia da API    |

## Ryan — Painel da administradora

Hoje o atalho do painel abre o site antigo, que edita outro banco. O painel novo usa as rotas `/admin`, já prontas.

| #  | P  | Tarefa                                        | Pronto quando                                                                 |
| -- | -- | --------------------------------------------- | ----------------------------------------------------------------------------- |
| R1 | P1 | Área `/admin` protegida                       | Só `role = admin` entra; o atalho em `conta.tsx` aponta para ela (combinar com Maria) |
| R2 | P1 | E-books                                       | Criar, editar, enviar PDF e capa, ativar e desativar                           |
| R3 | P1 | Pedidos e entregas                            | Lista com filtro, estado e reenvio do PDF                                      |
| R4 | P1 | Configuração da loja                          | Editar kit e e-mail de suporte                                                 |
| R5 | P2 | Artigos                                       | Editor com prévia, rascunho e publicação                                       |
| R6 | P2 | Resumo de vendas                              | Total por período, mais vendidos e falhas de entrega (pedir rota ao Jean)      |
| R7 | P3 | Moderar avaliações e cupons                   | Usa J5 e J6                                                                    |

## Neto — Infra, pagamento e qualidade

| #  | P  | Tarefa                                        | Pronto quando                                                                 |
| -- | -- | --------------------------------------------- | ----------------------------------------------------------------------------- |
| N1 | P1 | CI no GitHub Actions                          | Testes da API e tipos do app rodam em todo PR; `main` e `develop` protegidas   |
| N2 | P1 | `package-lock.json` do `web`                  | Instalação reproduzível com `npm ci`                                           |
| N3 | P1 | Mercado Pago real (teste)                     | Pix, cartão, recusa e reembolso validados, com webhook                         |
| N4 | P1 | SMTP e domínio                                | SPF, DKIM e DMARC válidos; e-mails fora do spam                                |
| N5 | P1 | Servidor com HTTPS e backup                   | Checklist de `api/docs/docker-e-producao.md`; restauração testada              |
| N6 | P1 | Testes do `web`                               | Sessão e login cobertos; compra testada em Android e iOS reais                 |
| N7 | P2 | Builds das lojas                              | Ícone, splash, EAS e política de privacidade (usa J2 e M3)                     |
| N8 | P2 | Monitoramento                                 | Alerta de API fora do ar e de falha de pagamento ou entrega                    |

## Ordem

| Semana | Maria      | Jean       | Ryan       | Neto       |
| ------ | ---------- | ---------- | ---------- | ---------- |
| 1      | M2, M4     | J1, J2     | R1, R2     | N1, N2, N4 |
| 2      | M1, M3     | J3, J4     | R3, R4     | N3, N5     |
| 3      | M5, M6     | J5, J6     | R5, R6     | N6, N7     |
| 4      | M7, ajustes | J7, ajustes | R7, ajustes | N8, lançamento |

Dependências: J1 → M1 · J2 → M3 → N7 · J5 e J6 → R7.

## Combinados

1. Branch a partir da `develop`: `feat/M2-perfil`, `fix/N3-webhook`.
2. PR pequeno para a `develop`, com uma revisão. Maria revisa Ryan e vice-versa; Jean revisa Neto e vice-versa.
3. Só o Jean cria migrações do banco. Mudou uma rota: atualizar DTO, teste e `npm run docs:export`.
4. Arquivos disputados: avisar antes de mexer em `web/src/api`, `web/app/_layout.tsx` e `package.json`.
5. Segredos só no `.env`. O repositório é público.
