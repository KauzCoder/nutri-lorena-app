import { BadRequestException, Catch, ConflictException, HttpException, InternalServerErrorException, Logger, NotFoundException, PayloadTooLargeException, type ArgumentsHost } from '@nestjs/common'
import { BaseExceptionFilter } from '@nestjs/core'
import { Prisma } from '../generated/prisma/client.js'

const FRAMEWORK_MESSAGE = /JSON|^Failed to decode param|^Unexpected |^Too many |^Field |^Multipart: |^Malformed part/

/** Código do PostgreSQL (SQLSTATE) por trás de um erro do Prisma. */
const databaseCode = (error: Prisma.PrismaClientKnownRequestError) =>
  (error.meta as { driverAdapterError?: { cause?: { originalCode?: string } } } | undefined)?.driverAdapterError?.cause?.originalCode

/**
 * Formato único de erro: `{ statusCode, message, error }`, com `message` pronta para a tela
 * (texto ou lista, como o app espera). Detalhes internos só vão para o log.
 */
@Catch()
export class ApiExceptionFilter extends BaseExceptionFilter {
  private readonly log = new Logger('Erro')

  override catch(exception: unknown, host: ArgumentsHost) {
    super.catch(this.toHttp(exception), host)
  }

  /** Mensagens em inglês que o Nest gera para corpo, URL ou upload inválido. */
  private translate(exception: HttpException) {
    const status = exception.getStatus()
    if (status === 413) return new PayloadTooLargeException('O conteúdo enviado é grande demais.')
    if (status === 400 && FRAMEWORK_MESSAGE.test(exception.message)) return new BadRequestException('Requisição inválida.')
    return exception
  }

  private toHttp(exception: unknown): unknown {
    if (exception instanceof HttpException) return this.translate(exception)
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') return new ConflictException('Já existe um registro com esses dados.')
      if (exception.code === 'P2025') return new NotFoundException('Registro não encontrado.')
      if (exception.code === 'P2003') return new ConflictException('Este registro está em uso e não pode ser removido.')
      // Texto que o PostgreSQL não aceita (ex.: caractere nulo).
      if (databaseCode(exception) === '22021') return new BadRequestException('Dados inválidos.')
    }
    if (exception instanceof Prisma.PrismaClientValidationError) {
      // Ex.: `null` em um campo obrigatório de um PATCH.
      this.log.warn(exception.message)
      return new BadRequestException('Dados inválidos.')
    }
    // Erros 4xx do Express (ex.: JSON malformado, corpo grande demais).
    const status = (exception as { statusCode?: unknown } | null)?.statusCode
    if (typeof status === 'number' && status >= 400 && status < 500) {
      return new HttpException(status === 413 ? 'O conteúdo enviado é grande demais.' : 'Requisição inválida.', status)
    }
    this.log.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception))
    return new InternalServerErrorException('Algo deu errado. Tente novamente.')
  }
}
