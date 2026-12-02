import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiCreatedResponse, ApiExtraModels, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiQuery, ApiTags, getSchemaPath } from '@nestjs/swagger'
import { Public, Roles } from '../auth/decorators.js'
import { skipTake } from '../common/pagination.js'
import { uuidParam } from '../common/validation.js'
import { PrismaService } from '../prisma/prisma.module.js'
import { AdminPostDto, AdminPostsPageDto, CreatePostInput, PostDto, PostsPageDto, PostsQuery, toAdminPostDto, toPostDto, UpdatePostInput } from './posts.dto.js'

@Injectable()
export class PostsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublished(query?: PostsQuery): Promise<PostDto[] | PostsPageDto> {
    const where = { published: true }
    if (!query) {
      const posts = await this.prisma.post.findMany({ where, orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }] })
      return posts.map(toPostDto)
    }

    const page = query.page ?? 1
    const pageSize = query.pageSize ?? 20
    const [posts, total] = await Promise.all([
      this.prisma.post.findMany({ where, ...skipTake({ page, pageSize }), orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }] }),
      this.prisma.post.count({ where }),
    ])
    return { items: posts.map(toPostDto), page, pageSize, total, totalPages: Math.ceil(total / pageSize) }
  }

  async getPublished(slug: string) {
    const post = await this.prisma.post.findFirst({ where: { slug, published: true } })
    if (!post) throw new NotFoundException('Artigo não encontrado.')
    return toPostDto(post)
  }

  async listAll(query?: PostsQuery): Promise<AdminPostDto[] | AdminPostsPageDto> {
    if (!query) {
      return (await this.prisma.post.findMany({ orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }] })).map(toAdminPostDto)
    }

    const page = query.page ?? 1
    const pageSize = query.pageSize ?? 20
    const [posts, total] = await Promise.all([
      this.prisma.post.findMany({ ...skipTake({ page, pageSize }), orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }] }),
      this.prisma.post.count(),
    ])
    return { items: posts.map(toAdminPostDto), page, pageSize, total, totalPages: Math.ceil(total / pageSize) }
  }

  async create(data: CreatePostInput) {
    return toAdminPostDto(await this.prisma.post.create({ data: this.withDate(data) }))
  }

  async update(id: string, data: UpdatePostInput) {
    return toAdminPostDto(await this.prisma.post.update({ where: { id }, data: this.withDate(data) }))
  }

  async remove(id: string) {
    await this.prisma.post.delete({ where: { id } })
  }

  private withDate<T extends { publishedAt?: string }>(data: T) {
    return { ...data, publishedAt: data.publishedAt ? new Date(data.publishedAt) : undefined }
  }
}

@ApiTags('Blog')
@Public()
@Controller('posts')
export class PostsController {
  constructor(private readonly posts: PostsService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar artigos publicados',
    description: 'Do mais recente para o mais antigo. Sem paginação, mantém a lista em array; com page/pageSize, retorna items e metadados.',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, minimum: 1 })
  @ApiQuery({ name: 'pageSize', required: false, type: Number, minimum: 1, maximum: 100 })
  @ApiExtraModels(PostDto, PostsPageDto)
  @ApiOkResponse({
    schema: {
      oneOf: [
        { type: 'array', items: { $ref: getSchemaPath(PostDto) } },
        { $ref: getSchemaPath(PostsPageDto) },
      ],
    },
  })
  list(@Query() query: PostsQuery) {
    return this.posts.listPublished(query.page === undefined && query.pageSize === undefined ? undefined : query)
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Ler um artigo' })
  @ApiOkResponse({ type: PostDto })
  @ApiNotFoundResponse({ description: 'Não existe ou não está publicado.' })
  get(@Param('slug') slug: string) {
    return this.posts.getPublished(slug)
  }
}

@ApiTags('Admin · Blog')
@Roles('admin')
@Controller('admin/posts')
export class AdminPostsController {
  constructor(private readonly posts: PostsService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar todos os artigos (inclui rascunhos)',
    description: 'Sem paginação, mantém a lista em array; com page/pageSize, retorna items e metadados.',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, minimum: 1 })
  @ApiQuery({ name: 'pageSize', required: false, type: Number, minimum: 1, maximum: 100 })
  @ApiExtraModels(AdminPostDto, AdminPostsPageDto)
  @ApiOkResponse({
    schema: {
      oneOf: [
        { type: 'array', items: { $ref: getSchemaPath(AdminPostDto) } },
        { $ref: getSchemaPath(AdminPostsPageDto) },
      ],
    },
  })
  list(@Query() query: PostsQuery) {
    return this.posts.listAll(query.page === undefined && query.pageSize === undefined ? undefined : query)
  }

  @Post()
  @ApiOperation({ summary: 'Criar artigo' })
  @ApiCreatedResponse({ type: AdminPostDto })
  create(@Body() input: CreatePostInput) {
    return this.posts.create(input)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Editar artigo' })
  @ApiOkResponse({ type: AdminPostDto })
  update(@Param('id', uuidParam()) id: string, @Body() input: UpdatePostInput) {
    return this.posts.update(id, input)
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Excluir artigo' })
  @ApiNoContentResponse()
  remove(@Param('id', uuidParam()) id: string) {
    return this.posts.remove(id)
  }
}

@Module({ controllers: [PostsController, AdminPostsController], providers: [PostsService] })
export class PostsModule {}
