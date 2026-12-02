import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator'
import { PageQuery } from '../common/pagination.js'
import { OrderStatus } from '../generated/prisma/enums.js'

export class CheckoutInput {
  @ApiProperty({ enum: ['ebook', 'bundle'] })
  @IsIn(['ebook', 'bundle'])
  kind: 'ebook' | 'bundle'

  @ApiPropertyOptional({ description: 'Obrigatório quando kind = "ebook".' })
  @ValidateIf((o: CheckoutInput) => o.kind === 'ebook')
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  slug?: string

  @ApiPropertyOptional({ enum: ['app', 'web'], default: 'app', description: 'Para onde voltar depois do pagamento.' })
  @IsOptional()
  @IsIn(['app', 'web'])
  platform: 'app' | 'web' = 'app'

  @ApiPropertyOptional({ example: 'BEMVINDO10' })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z0-9][A-Z0-9_-]{2,31}$/)
  couponCode?: string
}

export class CheckoutResultDto {
  @ApiProperty({ description: 'Página de pagamento do Mercado Pago.' }) url: string
  @ApiProperty({ format: 'uuid' }) orderId: string
}

export class OrderSyncDto {
  @ApiProperty({ enum: [...Object.values(OrderStatus), 'not_found'] }) status: OrderStatus | 'not_found'
  @ApiPropertyOptional() title?: string
  @ApiPropertyOptional({ enum: ['ebook', 'bundle'] }) kind?: 'ebook' | 'bundle'
}

export class AdminOrdersQuery extends PageQuery {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsIn(Object.values(OrderStatus))
  status?: OrderStatus
}

export class AdminOrderDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() title: string
  @ApiProperty({ enum: ['ebook', 'bundle'] }) kind: string
  @ApiProperty() subtotal: number
  @ApiProperty() discount: number
  @ApiProperty() amount: number
  @ApiProperty({ type: String, nullable: true }) couponCode: string | null
  @ApiProperty({ enum: OrderStatus }) status: OrderStatus
  @ApiProperty({ enum: ['test', 'production'] }) environment: string
  @ApiProperty() customerName: string
  @ApiProperty() customerEmail: string
  @ApiProperty({ type: String, nullable: true }) paymentId: string | null
  @ApiProperty({ type: Date, nullable: true }) approvedAt: Date | null
  @ApiProperty() createdAt: Date
}

export class AdminOrdersDto {
  @ApiProperty({ type: [AdminOrderDto] }) items: AdminOrderDto[]
  @ApiProperty() total: number
}
