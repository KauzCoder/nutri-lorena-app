// Conteúdo de demonstração para testar o app localmente. Não roda em produção nem altera o que já existe.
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

const ebooks = [
  { slug: 'demo-receitas', title: '[Demo] Receitas', category: 'Receitas', image: 'mealprep', price: 39.9, oldPrice: 59.9, recipes: 30 },
  { slug: 'demo-fitness', title: '[Demo] Fitness', category: 'Fitness', image: 'fitness', price: 49.9, oldPrice: null, recipes: null },
]
const posts = [
  { slug: 'demo-artigo', title: '[Demo] Primeiro artigo', category: 'Alimentação', image: 'bowl' },
  { slug: 'demo-cafe-da-manha', title: '[Demo] Café da manhã', category: 'Receitas', image: 'breakfast' },
]

const app = await NestFactory.createApplicationContext(CliModule, { logger: ['error'] })
try {
  if (app.get(Env).NODE_ENV === 'production') throw new Error('O conteúdo de demonstração não é permitido em produção.')
  await app.init()
  const prisma = app.get(PrismaService)
  for (const [sortOrder, e] of ebooks.entries()) {
    if (await prisma.ebook.findUnique({ where: { slug: e.slug } })) continue
    const pdfPath = await app.get(StorageService).savePdf(PDF)
    await prisma.ebook.create({
      data: { ...e, sortOrder, pdfPath, active: true, subtitle: 'E-book de demonstração.', pages: 40, description: 'Texto de demonstração.', includes: ['Item de exemplo'], forWho: ['Quem está testando o app'] },
    })
  }
  for (const p of posts) {
    await prisma.post.upsert({
      where: { slug: p.slug },
      update: {},
      create: { ...p, excerpt: 'Resumo de demonstração.', readMinutes: 3, published: true, body: 'Parágrafo de exemplo.\n\n## Subtítulo\n\n- Item um\n- Item dois\n\n> Citação de exemplo.' },
    })
  }
  console.log('Conteúdo de demonstração pronto.')
} finally {
  await app.close()
}
