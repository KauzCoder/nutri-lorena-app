// Conteúdo de demonstração para testar o app localmente. Não roda em produção nem altera o que já existe.
// Tudo usa slugs "demo-…": para limpar, apague os registros com esse prefixo.
import 'reflect-metadata'
import { Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { EnvModule } from '../config/env.module.js'
import { Env } from '../config/env.js'
import { PrismaModule, PrismaService } from '../prisma/prisma.module.js'
import { StorageModule, StorageService } from '../storage/storage.service.js'

@Module({ imports: [EnvModule, PrismaModule, StorageModule] })
class CliModule {}

const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
)

/** `image` usa as ilustrações embutidas no app (web/assets/images). */
const ebooks = [
  {
    slug: 'demo-receitas-fit',
    title: 'Receitas Fit para a Semana',
    subtitle: 'Marmitas práticas, saborosas e equilibradas para o dia a dia.',
    category: 'Receitas',
    image: 'mealprep',
    price: 39.9,
    oldPrice: 59.9,
    pages: 64,
    recipes: 40,
    badge: 'Mais vendido',
    includes: ['40 receitas com modo de preparo passo a passo', 'Cardápio de 4 semanas', 'Lista de compras organizada por seção do mercado', 'Dicas de congelamento'],
    forWho: ['Quem quer parar de improvisar no almoço', 'Quem tem pouco tempo para cozinhar durante a semana'],
  },
  {
    slug: 'demo-cafe-da-manha',
    title: 'Cafés da Manhã Nutritivos',
    subtitle: 'Opções rápidas que dão energia e saciedade até o almoço.',
    category: 'Receitas',
    image: 'breakfast',
    price: 29.9,
    oldPrice: null,
    pages: 48,
    recipes: 30,
    badge: null,
    includes: ['30 receitas doces e salgadas', 'Versões sem glúten e sem lactose', 'Combinações prontas de proteína e fibra'],
    forWho: ['Quem sai de casa sem tomar café', 'Quem sente fome no meio da manhã'],
  },
  {
    slug: 'demo-nutricao-treino',
    title: 'Nutrição para Quem Treina',
    subtitle: 'O que comer antes, durante e depois do treino, sem complicação.',
    category: 'Fitness',
    image: 'fitness',
    price: 49.9,
    oldPrice: null,
    pages: 80,
    recipes: null,
    badge: null,
    includes: ['Guia de pré e pós-treino', 'Hidratação e suplementação com base em evidência', 'Planos para treino de manhã, à tarde e à noite'],
    forWho: ['Quem treina musculação ou corrida', 'Quem quer melhorar o rendimento com comida de verdade'],
  },
  {
    slug: 'demo-smoothies',
    title: 'Smoothies e Sucos Funcionais',
    subtitle: 'Bebidas coloridas para lanches leves e cheios de nutrientes.',
    category: 'Receitas',
    image: 'smoothie',
    price: 24.9,
    oldPrice: 34.9,
    pages: 36,
    recipes: 25,
    badge: 'Promoção',
    includes: ['25 receitas com frutas da estação', 'Tabela de combinações', 'Como deixar o smoothie mais saciante'],
    forWho: ['Quem quer aumentar o consumo de frutas e vegetais', 'Quem procura lanches rápidos'],
  },
  {
    slug: 'demo-chas-sono',
    title: 'Chás, Sono e Bem-estar',
    subtitle: 'Rotinas simples para desacelerar e dormir melhor.',
    category: 'Bem-estar',
    image: 'tea',
    price: 27.9,
    oldPrice: null,
    pages: 42,
    recipes: 15,
    badge: null,
    includes: ['15 blends de chás e infusões', 'Rotina noturna em 5 passos', 'Alimentos que ajudam (e atrapalham) o sono'],
    forWho: ['Quem tem dificuldade para relaxar à noite', 'Quem quer criar hábitos mais calmos'],
  },
  {
    slug: 'demo-doces-saudaveis',
    title: 'Doces Saudáveis sem Culpa',
    subtitle: 'Sobremesas com ingredientes simples e menos açúcar.',
    category: 'Receitas',
    image: 'sweets',
    price: 32.9,
    oldPrice: null,
    pages: 52,
    recipes: 25,
    badge: 'Novo',
    includes: ['25 receitas de doces e lanches', 'Substituições do açúcar refinado', 'Porções que cabem no seu plano'],
    forWho: ['Quem não abre mão de um docinho', 'Quem quer receitas para a família toda'],
  },
]

const body = (intro: string, topics: string[], quote: string) =>
  [intro, '## O que muda na prática', topics.map((t) => `- ${t}`).join('\n'), `> ${quote}`, 'Comece por uma mudança de cada vez e observe como o seu corpo responde.'].join('\n\n')

const posts = [
  {
    slug: 'demo-prato-equilibrado',
    title: 'Como montar um prato equilibrado',
    excerpt: 'Metade de vegetais, um quarto de proteína e um quarto de carboidrato: entenda o método e adapte à sua rotina.',
    category: 'Alimentação',
    image: 'bowl',
    readMinutes: 5,
    body: body(
      'Não existe prato perfeito, mas existe uma forma simples de garantir variedade e saciedade em cada refeição.',
      ['Comece pelos vegetais: eles trazem fibras e volume', 'Escolha uma fonte de proteína por refeição', 'Prefira carboidratos integrais e tubérculos'],
      'Um prato colorido costuma ser um prato mais nutritivo.',
    ),
  },
  {
    slug: 'demo-marmitas-semana',
    title: 'Marmitas da semana em duas horas',
    excerpt: 'Um roteiro de preparo para cozinhar no domingo e comer bem até sexta-feira.',
    category: 'Receitas',
    image: 'mealprep',
    readMinutes: 7,
    body: body(
      'Organizar as marmitas economiza tempo e dinheiro, e evita decisões por impulso na hora da fome.',
      ['Asse vegetais e proteínas ao mesmo tempo no forno', 'Cozinhe uma base de grãos para a semana', 'Guarde molhos separados para não amolecer a comida'],
      'Planejar é o ingrediente que mais falta nas refeições do dia a dia.',
    ),
  },
  {
    slug: 'demo-cafe-que-sustenta',
    title: 'O café da manhã que sustenta até o almoço',
    excerpt: 'Proteína, fibra e gordura boa: a combinação que evita a fome no meio da manhã.',
    category: 'Receitas',
    image: 'breakfast',
    readMinutes: 4,
    body: body(
      'Se a fome aparece duas horas depois do café, provavelmente faltou proteína ou fibra na refeição.',
      ['Ovos, iogurte natural ou queijos ajudam na saciedade', 'Frutas inteiras saciam mais que sucos', 'Aveia e sementes acrescentam fibras'],
      'Café da manhã bom é o que funciona para a sua rotina.',
    ),
  },
  {
    slug: 'demo-antes-depois-treino',
    title: 'O que comer antes e depois do treino',
    excerpt: 'Combinações práticas para ter energia no treino e se recuperar melhor.',
    category: 'Fitness',
    image: 'fitness',
    readMinutes: 6,
    body: body(
      'A refeição certa ao redor do treino melhora o rendimento e a recuperação muscular.',
      ['Antes: carboidrato de fácil digestão, 1 a 2 horas antes', 'Depois: proteína com carboidrato para repor energia', 'Hidratação começa antes do treino, não durante'],
      'Comer bem é parte do treino.',
    ),
  },
  {
    slug: 'demo-guia-da-feira',
    title: 'Guia rápido da feira: o que está na estação',
    excerpt: 'Alimentos da estação são mais baratos, mais saborosos e mais nutritivos.',
    category: 'Alimentação',
    image: 'vegetables',
    readMinutes: 4,
    body: body(
      'Comprar o que está na safra é uma das formas mais simples de comer melhor gastando menos.',
      ['Vá à feira com uma lista, mas aberta a trocas', 'Prefira vegetais firmes e de cor viva', 'Higienize assim que chegar em casa para facilitar o uso'],
      'A feira é a melhor aula de nutrição que existe.',
    ),
  },
  {
    slug: 'demo-chas-noite',
    title: 'Chás que ajudam a desacelerar à noite',
    excerpt: 'Camomila, melissa e outras ervas para incluir na rotina antes de dormir.',
    category: 'Bem-estar',
    image: 'tea',
    readMinutes: 3,
    body: body(
      'O ritual de preparar um chá já sinaliza ao corpo que o dia está terminando.',
      ['Camomila e melissa têm efeito calmante suave', 'Evite chás com cafeína depois das 16h', 'Reduza telas na última hora antes de deitar'],
      'Dormir bem também é cuidar da alimentação.',
    ),
  },
  {
    slug: 'demo-smoothie-verde',
    title: 'Smoothie verde que até quem não gosta aprova',
    excerpt: 'A proporção certa de frutas e folhas para um sabor suave e refrescante.',
    category: 'Receitas',
    image: 'smoothie',
    readMinutes: 3,
    body: body(
      'O segredo de um bom smoothie verde é equilibrar o amargor das folhas com a doçura das frutas.',
      ['Use fruta congelada para dar cremosidade', 'Comece com pouca folha e aumente aos poucos', 'Uma fonte de proteína deixa o lanche mais completo'],
      'Pequenas trocas, grandes resultados.',
    ),
  },
  {
    slug: 'demo-vontade-de-doce',
    title: 'Vontade de doce: cinco trocas inteligentes',
    excerpt: 'Como lidar com a vontade de doce sem culpa e sem radicalismo.',
    category: 'Bem-estar',
    image: 'sweets',
    readMinutes: 5,
    body: body(
      'Sentir vontade de doce é normal. O importante é entender quando ela aparece e ter boas opções por perto.',
      ['Frutas com pasta de amendoim ou cacau', 'Chocolate 70% em pequenas porções', 'Refeições completas reduzem a vontade ao longo do dia'],
      'Comer com prazer faz parte de uma alimentação saudável.',
    ),
  },
]

const DAY = 24 * 60 * 60 * 1000

const app = await NestFactory.createApplicationContext(CliModule, { logger: ['error'] })
try {
  if (app.get(Env).NODE_ENV === 'production') throw new Error('O conteúdo de demonstração não é permitido em produção.')
  await app.init()
  const prisma = app.get(PrismaService)
  let created = 0
  for (const [sortOrder, e] of ebooks.entries()) {
    if (await prisma.ebook.findUnique({ where: { slug: e.slug } })) continue
    const pdfPath = await app.get(StorageService).savePdf(PDF)
    await prisma.ebook.create({ data: { ...e, sortOrder, pdfPath, active: true, description: `${e.subtitle} Conteúdo de exemplo para testar a loja.` } })
    created++
  }
  for (const [i, p] of posts.entries()) {
    const existing = await prisma.post.findUnique({ where: { slug: p.slug } })
    if (existing) continue
    await prisma.post.create({ data: { ...p, published: true, publishedAt: new Date(Date.now() - i * 3 * DAY) } })
    created++
  }
  const settings = await prisma.storeSettings.findUniqueOrThrow({ where: { id: 1 } })
  // Liga o kit só se ele ainda não foi configurado, para a seção aparecer no app.
  if (Number(settings.bundlePrice) === 0) {
    await prisma.storeSettings.update({
      where: { id: 1 },
      data: { bundleActive: true, bundlePrice: 149.9, bundleTitle: 'Kit Completo', bundleDescription: 'Todos os e-books da loja em um único pacote, com desconto.', supportEmail: settings.supportEmail || 'suporte@exemplo.com' },
    })
  }
  console.log(`Conteúdo de demonstração pronto (${created} itens novos).`)
} finally {
  await app.close()
}
