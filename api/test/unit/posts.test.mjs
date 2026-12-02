import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PostsService } from '../../dist/posts/posts.module.js'

function createService() {
  const posts = Array.from({ length: 3 }, (_, index) => ({
    id: `id-${index + 1}`,
    slug: `post-${index + 1}`,
    title: `Post ${index + 1}`,
    excerpt: 'Resumo',
    category: 'Receitas',
    image: 'bowl',
    readMinutes: 5,
    publishedAt: new Date(`2026-01-0${index + 1}T00:00:00Z`),
    body: 'Conteúdo',
    published: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  }))
  const calls = []
  const prisma = {
    post: {
      async findMany(query) {
        calls.push(query)
        return query.skip === undefined ? posts : posts.slice(query.skip, query.skip + query.take)
      },
      async count() {
        return posts.length
      },
    },
  }
  return { service: new PostsService(prisma), calls }
}

test('a lista sem paginação mantém o array esperado pelo app existente', async () => {
  const { service, calls } = createService()
  const result = await service.listPublished()

  assert.ok(Array.isArray(result))
  assert.equal(result.length, 3)
  assert.equal(calls[0].take, undefined)
})

test('a lista paginada retorna os itens da página e o total', async () => {
  const { service, calls } = createService()
  const result = await service.listPublished({ page: 2, pageSize: 2 })

  assert.deepEqual(result.items.map((post) => post.slug), ['post-3'])
  assert.equal(result.page, 2)
  assert.equal(result.pageSize, 2)
  assert.equal(result.total, 3)
  assert.equal(result.totalPages, 2)
  assert.equal(calls[0].skip, 2)
  assert.equal(calls[0].take, 2)
})
