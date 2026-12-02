import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional } from 'class-validator'
import { PageQuery } from '../common/pagination.js'
import { DeliveryStatus, ReviewStatus } from '../generated/prisma/enums.js'

export class SendResultDto {
  @ApiProperty() sent: boolean
  @ApiProperty({ type: String, nullable: true }) error: string | null
}

export class ResendResultDto extends SendResultDto {
  @ApiProperty({ description: 'Reenvios que ainda restam hoje.' }) left: number
}

export class ConfirmDto {
  @ApiProperty() ok: boolean
}

export class AdminPurchasesQuery extends PageQuery {
  @ApiPropertyOptional({ enum: DeliveryStatus })
  @IsOptional()
  @IsIn(Object.values(DeliveryStatus))
  status?: DeliveryStatus
}

export class AdminPurchaseDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() ebookTitle: string
  @ApiProperty() customerName: string
  @ApiProperty() email: string
  @ApiProperty({ enum: DeliveryStatus }) status: DeliveryStatus
  @ApiProperty({ type: String, nullable: true }) error: string | null
  @ApiProperty({ type: Date, nullable: true }) lastSentAt: Date | null
  @ApiProperty({ type: Date, nullable: true }) confirmedAt: Date | null
  @ApiProperty({ type: Date, nullable: true, description: 'Preenchido quando o pedido foi reembolsado.' }) revokedAt: Date | null
  @ApiProperty() purchasedAt: Date
}

export class AdminPurchasesDto {
  @ApiProperty({ type: [AdminPurchaseDto] }) items: AdminPurchaseDto[]
  @ApiProperty() total: number
}

export class LibraryEbookDto {
  @ApiProperty() slug: string
  @ApiProperty() title: string
  @ApiProperty() subtitle: string
  @ApiProperty() image: string
  @ApiProperty() category: string
}

export class LibraryReviewDto {
  @ApiProperty({ enum: ReviewStatus }) status: ReviewStatus
}

export class LibraryItemDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() email: string
  @ApiProperty({ enum: DeliveryStatus }) status: DeliveryStatus
  @ApiProperty({ type: String, nullable: true }) error: string | null
  @ApiProperty({ type: Date, nullable: true }) lastSentAt: Date | null
  @ApiProperty({ type: Date, nullable: true }) confirmedAt: Date | null
  @ApiProperty() purchasedAt: Date
  @ApiProperty({ type: LibraryEbookDto, nullable: true }) ebook: LibraryEbookDto | null
  @ApiProperty({ type: LibraryReviewDto, nullable: true, description: 'Estado da avaliação enviada para esta compra.' })
  review: LibraryReviewDto | null
  @ApiProperty() resendsLeft: number
}

export class LibraryOrderDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() title: string
  @ApiProperty() amount: number
  @ApiProperty({ enum: ['pending', 'approved', 'rejected', 'cancelled'] }) status: string
  @ApiProperty() createdAt: Date
  @ApiProperty({ enum: ['test', 'production'] }) environment: string
}

export class LibraryDto {
  @ApiProperty({ type: [LibraryItemDto] }) items: LibraryItemDto[]
  @ApiProperty({ type: [LibraryOrderDto], description: 'Os 20 pedidos mais recentes.' }) orders: LibraryOrderDto[]
  @ApiProperty({ example: 3 }) maxResends: number
}
