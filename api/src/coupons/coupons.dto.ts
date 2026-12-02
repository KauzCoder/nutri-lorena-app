import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import { IsBoolean, IsDateString, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Min, ValidateIf } from 'class-validator'
import { CouponType } from '../generated/prisma/enums.js'

const normalizeCode = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toUpperCase() : value)

export class CreateCouponInput {
  @ApiProperty({ example: 'BEMVINDO10', minLength: 3, maxLength: 32 })
  @Transform(normalizeCode)
  @IsString()
  @Matches(/^[A-Z0-9][A-Z0-9_-]{2,31}$/)
  code: string

  @ApiProperty({ enum: CouponType })
  @IsIn(Object.values(CouponType))
  type: CouponType

  @ApiProperty({ description: 'Percentual entre 0 e 100 ou valor fixo em reais.' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  value: number

  @ApiPropertyOptional({ format: 'date-time' })
  @ValidateIf((_, value) => value !== undefined)
  @IsDateString()
  validFrom?: string

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  @IsOptional()
  @IsDateString()
  validUntil?: string | null

  @ApiPropertyOptional({ minimum: 1, nullable: true, description: 'Nulo = sem limite de usos.' })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  maxUses?: number | null
}

export class UpdateCouponInput {
  @ApiPropertyOptional({ minLength: 3, maxLength: 32 })
  @Transform(normalizeCode)
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(/^[A-Z0-9][A-Z0-9_-]{2,31}$/)
  code?: string

  @ApiPropertyOptional({ enum: CouponType })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(Object.values(CouponType))
  type?: CouponType

  @ApiPropertyOptional({ description: 'Percentual entre 0 e 100 ou valor fixo em reais.' })
  @Type(() => Number)
  @ValidateIf((_, value) => value !== undefined)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  value?: number

  @ApiPropertyOptional({ format: 'date-time' })
  @ValidateIf((_, value) => value !== undefined)
  @IsDateString()
  validFrom?: string

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  @IsOptional()
  @IsDateString()
  validUntil?: string | null

  @ApiPropertyOptional({ minimum: 1, nullable: true, description: 'Nulo = sem limite de usos.' })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  maxUses?: number | null

  @ApiPropertyOptional()
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  active?: boolean
}

export class AdminCouponDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() code: string
  @ApiProperty({ enum: CouponType }) type: CouponType
  @ApiProperty() value: number
  @ApiProperty() validFrom: Date
  @ApiProperty({ type: Date, nullable: true }) validUntil: Date | null
  @ApiProperty({ type: Number, nullable: true }) maxUses: number | null
  @ApiProperty() usedCount: number
  @ApiProperty() active: boolean
}

export class AdminCouponsDto {
  @ApiProperty({ type: [AdminCouponDto] }) items: AdminCouponDto[]
}
