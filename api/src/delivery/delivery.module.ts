import { Controller, Get, HttpCode, Module, Param, Post, Query, Res, StreamableFile } from '@nestjs/common'
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import type { Response } from 'express'
import { Authenticated, CurrentUser, Public, Roles, type AuthUser } from '../auth/decorators.js'
import { htmlPage } from '../common/html.js'
import { MINUTE } from '../common/time.js'
import { uuidParam } from '../common/validation.js'
import { AdminPurchasesDto, AdminPurchasesQuery, ConfirmDto, LibraryDto, ResendResultDto, SendResultDto } from './delivery.dto.js'
import { DeliveryService } from './delivery.service.js'
import { LibraryService } from './library.service.js'

@ApiTags('Minhas compras')
@Controller()
export class DeliveryController {
  constructor(
    private readonly delivery: DeliveryService,
    private readonly library: LibraryService,
  ) {}

  @Get('me/library')
  @Authenticated()
  @ApiOperation({ summary: 'E-books e pedidos da cliente' })
  @ApiOkResponse({ type: LibraryDto })
  myLibrary(@CurrentUser() user: AuthUser) {
    return this.library.get(user.id)
  }

  @Post('purchases/:id/resend')
  @HttpCode(200)
  @Authenticated()
  @ApiOperation({ summary: 'Reenviar o PDF', description: 'Até 3 por e-book por dia (fuso de São Paulo). No limite, responde 200 com `sent: false`.' })
  @ApiOkResponse({ type: ResendResultDto })
  @ApiNotFoundResponse({ description: 'Não existe ou é de outra pessoa.' })
  resend(@CurrentUser() user: AuthUser, @Param('id', uuidParam()) id: string) {
    return this.delivery.resend(user.id, id)
  }

  @Post('purchases/:id/confirm')
  @HttpCode(200)
  @Authenticated()
  @ApiOperation({ summary: 'Confirmar que recebeu o PDF' })
  @ApiOkResponse({ type: ConfirmDto })
  @ApiNotFoundResponse({ description: 'Não existe ou é de outra pessoa.' })
  confirm(@CurrentUser() user: AuthUser, @Param('id', uuidParam()) id: string) {
    return this.delivery.confirm(user.id, id)
  }

  @Get('downloads/:token')
  @Public()
  @Throttle({ default: { limit: 30, ttl: MINUTE } })
  @ApiOperation({ summary: 'Baixar o PDF pelo link do e-mail' })
  @ApiOkResponse({ description: 'Arquivo PDF.' })
  async download(@Param('token') token: string, @Res({ passthrough: true }) response: Response) {
    response.setHeader('Cache-Control', 'private, no-store')
    const result = await this.delivery.openDownload(token)
    if (!result) {
      response.status(404).type('html')
      return htmlPage('Link indisponível', '<p>Este link é inválido ou já venceu. Peça um novo em Minhas compras, no aplicativo.</p>')
    }
    if ('redirect' in result) {
      response.redirect(302, result.redirect)
      return
    }
    return new StreamableFile(result.file.stream as never, { type: 'application/pdf', length: result.file.size, disposition: `attachment; filename="${result.filename}"` })
  }
}

@ApiTags('Admin · Vendas')
@Roles('admin')
@Controller('admin/purchases')
export class AdminPurchasesController {
  constructor(private readonly delivery: DeliveryService) {}

  @Get()
  @ApiOperation({ summary: 'Listar entregas' })
  @ApiOkResponse({ type: AdminPurchasesDto })
  list(@Query() query: AdminPurchasesQuery) {
    return this.delivery.list(query)
  }

  @Post(':id/resend')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reenviar o PDF (sem limite diário)' })
  @ApiOkResponse({ type: SendResultDto })
  resend(@Param('id', uuidParam()) id: string) {
    return this.delivery.adminResend(id)
  }
}

@Module({
  controllers: [DeliveryController, AdminPurchasesController],
  providers: [DeliveryService, LibraryService],
  exports: [DeliveryService],
})
export class DeliveryModule {}
