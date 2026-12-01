import { applyDecorators } from '@nestjs/common'
import { ApiProperty } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { ArrayMaxSize, IsArray, IsNumber, IsString, Length, Matches, MaxLength, Min, Max } from 'class-validator'

const trim = (value: unknown) => (typeof value === 'string' ? value.trim() : value)

/** Texto de 1 a `max` caracteres, sem espaços nas pontas. */
export const Text = (max: number, min = 1) =>
  applyDecorators(ApiProperty({ minLength: min, maxLength: max }), Transform(({ value }) => trim(value)), IsString(), Length(min, max))

export const Slug = () =>
  applyDecorators(
    ApiProperty({ example: 'receitas-fit' }),
    IsString(),
    MaxLength(120),
    Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, { message: 'O slug deve ter só letras minúsculas, números e hífens.' }),
  )

/** Chave embutida do app ("bowl"), upload da API ("media/…") ou URL https. */
export const ImageRef = () =>
  applyDecorators(
    ApiProperty({ example: 'bowl', description: 'Chave embutida do app, "media/<caminho>" ou URL https.' }),
    IsString(),
    MaxLength(500),
    Matches(/^([a-z0-9-]+|media\/[\w./-]+|https:\/\/\S+)$/, { message: 'A imagem deve ser uma chave do app, "media/<caminho>" ou URL https.' }),
  )

export const Money = (min = 0.01) =>
  applyDecorators(ApiProperty({ example: 49.9, minimum: min }), IsNumber({ maxDecimalPlaces: 2 }), Min(min), Max(99_999))

export const TextList = () =>
  applyDecorators(
    ApiProperty({ type: [String] }),
    Transform(({ value }) => (Array.isArray(value) ? value.map(trim) : value)),
    IsArray(),
    ArrayMaxSize(50),
    IsString({ each: true }),
    Length(1, 300, { each: true }),
  )
