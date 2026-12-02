import { ConflictException, Body, Controller, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiConflictResponse, ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import { Prisma } from '../generated/prisma/client.js'
import { Authenticated, CurrentUser, Public, Roles, type AuthUser } from '../auth/decorators.js'
import { MINUTE } from '../common/time.js'
import { skipTake } from '../common/pagination.js'
import { uuidParam } from '../common/validation.js'
import { PrismaService } from '../prisma/prisma.module.js'
import { AdminReviewsDto, AdminReviewsQuery, CreateReviewInput, EbookReviewsDto, ReviewStatusInput } from './reviews.dto.js'

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic(ebookSlug: string): Promise<EbookReviewsDto> {
    const ebook = await this.prisma.ebook.findFirst({ where: { slug: ebookSlug, active: true }, select: { id: true } })
    if (!ebook) throw new NotFoundException('E-book não encontrado.')
    const where = {
      status: 'approved' as const,
      purchase: { is: { ebookId: ebook.id, revokedAt: null, order: { is: { status: 'approved' as const } } } },
    }
    const [reviews, aggregate] = await Promise.all([
      this.prisma.ebookReview.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: { id: true, rating: true, comment: true, createdAt: true },
      }),
      this.prisma.ebookReview.aggregate({ where, _count: { _all: true }, _avg: { rating: true } }),
    ])
    return {
      total: aggregate._count._all,
      averageRating: aggregate._avg.rating,
      items: reviews,
    }
  }

  async create(userId: string, purchaseId: string, input: CreateReviewInput) {
    const purchase = await this.prisma.purchase.findFirst({
      where: {
        id: purchaseId,
        userId,
        revokedAt: null,
        order: { is: { status: 'approved', approvedAt: { not: null } } },
      },
      select: { id: true },
    })
    if (!purchase) throw new NotFoundException('Compra não encontrada ou ainda não aprovada.')
    try {
      return await this.prisma.ebookReview.create({
        data: { purchaseId: purchase.id, rating: input.rating, comment: input.comment },
        select: { id: true, rating: true, comment: true, status: true, createdAt: true },
      })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Esta compra já tem uma avaliação.')
      }
      throw error
    }
  }

  async listAdmin(query: AdminReviewsQuery): Promise<AdminReviewsDto> {
    const where = query.status ? { status: query.status } : {}
    const [reviews, total] = await Promise.all([
      this.prisma.ebookReview.findMany({
        where,
        ...skipTake(query),
        orderBy: { createdAt: 'desc' },
        include: {
          purchase: {
            select: {
              id: true,
              user: { select: { fullName: true, email: true } },
              ebook: { select: { title: true, slug: true } },
            },
          },
        },
      }),
      this.prisma.ebookReview.count({ where }),
    ])
    return {
      total,
      items: reviews.map(({ purchase, ...review }) => ({
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        status: review.status,
        moderatedAt: review.moderatedAt,
        purchaseId: purchase.id,
        ebookTitle: purchase.ebook.title,
        ebookSlug: purchase.ebook.slug,
        customerName: purchase.user.fullName,
        customerEmail: purchase.user.email,
        createdAt: review.createdAt,
      })),
    }
  }

  async moderate(id: string, status: 'approved' | 'rejected') {
    const review = await this.prisma.ebookReview.findUnique({ where: { id }, select: { id: true } })
    if (!review) throw new NotFoundException('Avaliação não encontrada.')
    return this.prisma.ebookReview.update({
      where: { id },
      data: { status, moderatedAt: new Date() },
    })
  }
}

@ApiTags('Avaliações')
@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get('ebooks/:slug/reviews')
  @Public()
  @ApiOperation({ summary: 'Listar avaliações aprovadas de um e-book' })
  @ApiOkResponse({ type: EbookReviewsDto })
  list(@Param('slug') slug: string) {
    return this.reviews.listPublic(slug)
  }

  @Post('purchases/:id/review')
  @Authenticated()
  @Throttle({ default: { limit: 5, ttl: MINUTE } })
  @ApiOperation({ summary: 'Avaliar um e-book comprado e aprovado' })
  @ApiCreatedResponse({ description: 'Avaliação enviada para moderação.' })
  @ApiNotFoundResponse({ description: 'Compra inexistente, de outra pessoa, reembolsada ou não aprovada.' })
  @ApiConflictResponse({ description: 'Já existe uma avaliação para esta compra.' })
  create(@CurrentUser() user: AuthUser, @Param('id', uuidParam()) id: string, @Body() input: CreateReviewInput) {
    return this.reviews.create(user.id, id, input)
  }
}

@ApiTags('Admin · Avaliações')
@Roles('admin')
@Controller('admin/reviews')
export class AdminReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar avaliações para moderação' })
  @ApiOkResponse({ type: AdminReviewsDto })
  list(@Query() query: AdminReviewsQuery) {
    return this.reviews.listAdmin(query)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Aprovar ou rejeitar uma avaliação' })
  @ApiOkResponse({ description: 'Avaliação moderada.' })
  moderate(@Param('id', uuidParam()) id: string, @Body() input: ReviewStatusInput) {
    return this.reviews.moderate(id, input.status)
  }
}

@Module({
  controllers: [ReviewsController, AdminReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
