import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, NotFoundException, Param, Patch, Post } from '@nestjs/common'
import { ApiCreatedResponse, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger'
import { Public, Roles } from '../auth/decorators.js'
import { uuidParam } from '../common/validation.js'
import { PrismaService } from '../prisma/prisma.module.js'
import { AdminPostDto, CreatePostInput, PostDto, toAdminPostDto, toPostDto, UpdatePostInput } from './posts.dto.js'

@Injectable()
export class PostsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublished() {
    const posts = await this.prisma.post.findMany({ where: { published: true }, orderBy: { publishedAt: 'desc' } })
    return posts.map(toPostDto)
  }

  async getPublished(slug: string) {
    const post = await this.prisma.post.findFirst({ where: { slug, published: true } })
    if (!post) throw new NotFoundException('Artigo não encontrado.')
    return toPostDto(post)
  }

  async listAll() {
    return (await this.prisma.post.findMany({ orderBy: { publishedAt: 'desc' } })).map(toAdminPostDto)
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
  @ApiOperation({ summary: 'Listar artigos publicados', description: 'Do mais recente para o mais antigo.' })
  @ApiOkResponse({ type: [PostDto] })
  list() {
    return this.posts.listPublished()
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
  @ApiOperation({ summary: 'Listar todos os artigos (inclui rascunhos)' })
  @ApiOkResponse({ type: [AdminPostDto] })
  list() {
    return this.posts.listAll()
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
