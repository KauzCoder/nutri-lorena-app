import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, Injectable, Module, NotFoundException, Param, Patch, Post } from '@nestjs/common'
import { ApiConflictResponse, ApiCreatedResponse, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger'
import { Prisma } from '../generated/prisma/client.js'
import { CouponType } from '../generated/prisma/enums.js'
import { Roles } from '../auth/decorators.js'
import { uuidParam } from '../common/validation.js'
import { PrismaService, type Tx } from '../prisma/prisma.module.js'
import { AdminCouponDto, AdminCouponsDto, CreateCouponInput, UpdateCouponInput } from './coupons.dto.js'

const cents = (amount: number) => Math.round(amount * 100)
const money = (amount: number) => Math.round(amount) / 100
const couponUnavailable = () => new ConflictException('Cupom inválido, expirado ou sem usos disponíveis.')

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  async quote(tx: Tx, rawCode: string, subtotal: number) {
    const code = rawCode.trim().toUpperCase()
    await tx.$queryRaw`SELECT id FROM coupons WHERE code = ${code} FOR UPDATE`
    const coupon = await tx.coupon.findUnique({ where: { code } })
    const now = new Date()
    if (!coupon || !coupon.active || coupon.validFrom > now || (coupon.validUntil && coupon.validUntil <= now)) {
      throw couponUnavailable()
    }

    if (coupon.maxUses !== null) {
      const reservations = await tx.couponUse.count({
        where: { couponId: coupon.id, status: 'reserved', expiresAt: { gt: now } },
      })
      if (coupon.usedCount + reservations >= coupon.maxUses) throw couponUnavailable()
    }

    const subtotalCents = cents(subtotal)
    const valueCents = cents(Number(coupon.value))
    const discountCents = coupon.type === 'percentage'
      ? Math.round((subtotalCents * valueCents) / 10_000)
      : valueCents
    if (discountCents <= 0) throw new ConflictException('Este cupom não gera desconto para o valor do pedido.')
    if (discountCents >= subtotalCents) throw new ConflictException('O cupom não pode zerar o valor do pedido.')

    const discount = money(discountCents)
    return {
      couponId: coupon.id,
      couponCode: coupon.code,
      subtotal: money(subtotalCents),
      discount,
      amount: money(subtotalCents - discountCents),
    }
  }

  reserve(tx: Tx, couponId: string, orderId: string, expiresAt: Date) {
    return tx.couponUse.create({ data: { couponId, orderId, expiresAt } })
  }

  async approveUse(tx: Tx, orderId: string) {
    const use = await tx.couponUse.findUnique({ where: { orderId } })
    if (!use || use.status !== 'reserved') return
    await tx.$queryRaw`SELECT id FROM coupons WHERE id = ${use.couponId}::uuid FOR UPDATE`
    const updated = await tx.couponUse.updateMany({
      where: { id: use.id, status: 'reserved' },
      data: { status: 'approved', approvedAt: new Date() },
    })
    if (updated.count) await tx.coupon.update({ where: { id: use.couponId }, data: { usedCount: { increment: 1 } } })
  }

  async releaseUse(tx: Tx, orderId: string) {
    await tx.couponUse.updateMany({
      where: { orderId, status: 'reserved' },
      data: { status: 'released' },
    })
  }

  async list(): Promise<AdminCouponsDto> {
    const coupons = await this.prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } })
    return { items: coupons.map((coupon) => this.toDto(coupon)) }
  }

  async create(input: CreateCouponInput): Promise<AdminCouponDto> {
    const value = Number(input.value)
    this.validateTypeAndValue(input.type, value)
    const validFrom = input.validFrom ? new Date(input.validFrom) : new Date()
    const validUntil = input.validUntil ? new Date(input.validUntil) : null
    this.validateDates(validFrom, validUntil)
    try {
      return this.toDto(await this.prisma.coupon.create({
        data: {
          code: input.code.trim().toUpperCase(),
          type: input.type,
          value,
          validFrom,
          validUntil,
          maxUses: input.maxUses ?? null,
        },
      }))
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Já existe um cupom com esse código.')
      }
      throw error
    }
  }

  async update(id: string, input: UpdateCouponInput): Promise<AdminCouponDto> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM coupons WHERE id = ${id}::uuid FOR UPDATE`
        const current = await tx.coupon.findUnique({ where: { id } })
        if (!current) throw new NotFoundException('Cupom não encontrado.')
        const type = input.type ?? current.type
        const value = input.value === undefined ? Number(current.value) : Number(input.value)
        this.validateTypeAndValue(type, value)
        const validFrom = input.validFrom ? new Date(input.validFrom) : current.validFrom
        const validUntil = input.validUntil === undefined
          ? current.validUntil
          : input.validUntil === null ? null : new Date(input.validUntil)
        this.validateDates(validFrom, validUntil)

        if (input.maxUses !== undefined && input.maxUses !== null) {
          const reservations = await tx.couponUse.count({
            where: { couponId: id, status: 'reserved', expiresAt: { gt: new Date() } },
          })
          if (input.maxUses < current.usedCount + reservations) {
            throw new ConflictException('O limite não pode ser menor que os usos aprovados e reservados.')
          }
        }

        return this.toDto(await tx.coupon.update({
          where: { id },
          data: {
            code: input.code?.trim().toUpperCase(),
            type,
            value,
            validFrom,
            validUntil,
            maxUses: input.maxUses,
            active: input.active,
          },
        }))
      })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Já existe um cupom com esse código.')
      }
      throw error
    }
  }

  async deactivate(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM coupons WHERE id = ${id}::uuid FOR UPDATE`
      const current = await tx.coupon.findUnique({ where: { id }, select: { id: true } })
      if (!current) throw new NotFoundException('Cupom não encontrado.')
      await tx.coupon.update({ where: { id }, data: { active: false } })
    })
  }

  private validateTypeAndValue(type: CouponType, value: number) {
    if (!Number.isFinite(value) || value <= 0 || (type === 'percentage' && value > 100)) {
      throw new BadRequestException('Informe um percentual entre 0 e 100 ou um valor fixo positivo.')
    }
  }

  private validateDates(validFrom: Date, validUntil: Date | null) {
    if (validUntil && validUntil <= validFrom) throw new BadRequestException('A validade final precisa ser posterior à inicial.')
  }
  private toDto(coupon: {
    id: string
    code: string
    type: CouponType
    value: Prisma.Decimal
    validFrom: Date
    validUntil: Date | null
    maxUses: number | null
    usedCount: number
    active: boolean
  }): AdminCouponDto {
    return {
      id: coupon.id,
      code: coupon.code,
      type: coupon.type,
      value: Number(coupon.value),
      validFrom: coupon.validFrom,
      validUntil: coupon.validUntil,
      maxUses: coupon.maxUses,
      usedCount: coupon.usedCount,
      active: coupon.active,
    }
  }
}

@ApiTags('Admin · Cupons')
@Roles('admin')
@Controller('admin/coupons')
export class AdminCouponsController {
  constructor(private readonly coupons: CouponsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar cupons e usos aprovados' })
  @ApiOkResponse({ type: AdminCouponsDto })
  list() {
    return this.coupons.list()
  }

  @Post()
  @ApiOperation({ summary: 'Criar cupom' })
  @ApiCreatedResponse({ type: AdminCouponDto })
  @ApiConflictResponse({ description: 'Código já existe.' })
  create(@Body() input: CreateCouponInput) {
    return this.coupons.create(input)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Editar cupom' })
  @ApiOkResponse({ type: AdminCouponDto })
  @ApiNotFoundResponse({ description: 'Cupom não encontrado.' })
  update(@Param('id', uuidParam()) id: string, @Body() input: UpdateCouponInput) {
    return this.coupons.update(id, input)
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiOperation({ summary: 'Desativar cupom sem apagar o histórico' })
  @ApiNotFoundResponse({ description: 'Cupom não encontrado.' })
  deactivate(@Param('id', uuidParam()) id: string) {
    return this.coupons.deactivate(id)
  }
}

@Module({
  controllers: [AdminCouponsController],
  providers: [CouponsService],
  exports: [CouponsService],
})
export class CouponsModule {}
