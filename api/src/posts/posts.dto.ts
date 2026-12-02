import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsISO8601, IsOptional, Max, Min } from 'class-validator'
import { ImageRef, Slug, Text } from '../common/fields.js'
import type { Post } from '../generated/prisma/client.js'

/** Mesmas categorias de `src/lib/content.ts` do app. */
export const POST_CATEGORIES = ['Alimentação', 'Receitas', 'Fitness', 'Bem-estar']

export class PostDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() slug: string
  @ApiProperty() title: string
  @ApiProperty() excerpt: string
  @ApiProperty({ enum: POST_CATEGORIES }) category: string
  @ApiProperty({ example: 'bowl' }) image: string
  @ApiProperty() readMinutes: number
  @ApiProperty() publishedAt: Date
  @ApiProperty({ description: 'Texto do editor: "## " subtítulo, "> " citação, "- " lista, linha em branco separa parágrafos.' }) body: string
}

export class AdminPostDto extends PostDto {
  @ApiProperty() published: boolean
  @ApiProperty() createdAt: Date
  @ApiProperty() updatedAt: Date
}

export class PostsQuery {
  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 100_000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page?: number

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number
}

export class PostsPageDto {
  @ApiProperty({ type: [PostDto] }) items: PostDto[]
  @ApiProperty() page: number
  @ApiProperty() pageSize: number
  @ApiProperty() total: number
  @ApiProperty() totalPages: number
}

export class AdminPostsPageDto {
  @ApiProperty({ type: [AdminPostDto] }) items: AdminPostDto[]
  @ApiProperty() page: number
  @ApiProperty() pageSize: number
  @ApiProperty() total: number
  @ApiProperty() totalPages: number
}

export class CreatePostInput {
  @Slug() slug: string
  @Text(200) title: string
  @Text(500) excerpt: string
  @ApiProperty({ enum: POST_CATEGORIES }) @IsIn(POST_CATEGORIES) category: string
  @ImageRef() image: string
  @ApiProperty({ minimum: 1, maximum: 120 }) @IsInt() @Min(1) @Max(120) readMinutes: number
  @Text(100_000) body: string
  @ApiPropertyOptional({ default: false }) @IsOptional() @IsBoolean() published?: boolean
  @ApiPropertyOptional({ format: 'date-time' }) @IsOptional() @IsISO8601({ strict: true }) publishedAt?: string
}

export class UpdatePostInput extends PartialType(CreatePostInput) {}

export const toPostDto = (p: Post): PostDto => ({
  id: p.id,
  slug: p.slug,
  title: p.title,
  excerpt: p.excerpt,
  category: p.category,
  image: p.image,
  readMinutes: p.readMinutes,
  publishedAt: p.publishedAt,
  body: p.body,
})

export const toAdminPostDto = (p: Post): AdminPostDto => ({ ...toPostDto(p), published: p.published, createdAt: p.createdAt, updatedAt: p.updatedAt })
