import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator'
import { PageQuery } from '../common/pagination.js'
import { ReviewStatus } from '../generated/prisma/enums.js'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

export class CreateReviewInput {
  @ApiProperty({ minimum: 1, maximum: 5 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number

  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  comment: string
}

export class ReviewStatusInput {
  @ApiProperty({ enum: ['approved', 'rejected'] })
  @IsIn(['approved', 'rejected'])
  status: 'approved' | 'rejected'
}

export class AdminReviewsQuery extends PageQuery {
  @ApiPropertyOptional({ enum: ReviewStatus })
  @IsOptional()
  @IsIn(Object.values(ReviewStatus))
  status?: ReviewStatus
}

export class EbookReviewDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ minimum: 1, maximum: 5 }) rating: number
  @ApiProperty() comment: string
  @ApiProperty() createdAt: Date
}

export class EbookReviewsDto {
  @ApiProperty() total: number
  @ApiProperty({ type: Number, nullable: true }) averageRating: number | null
  @ApiProperty({ type: [EbookReviewDto] }) items: EbookReviewDto[]
}

export class AdminReviewDto extends EbookReviewDto {
  @ApiProperty({ enum: ReviewStatus }) status: ReviewStatus
  @ApiProperty({ type: Date, nullable: true }) moderatedAt: Date | null
  @ApiProperty({ format: 'uuid' }) purchaseId: string
  @ApiProperty() ebookTitle: string
  @ApiProperty() ebookSlug: string
  @ApiProperty() customerName: string
  @ApiProperty() customerEmail: string
}

export class AdminReviewsDto {
  @ApiProperty({ type: [AdminReviewDto] }) items: AdminReviewDto[]
  @ApiProperty() total: number
}
