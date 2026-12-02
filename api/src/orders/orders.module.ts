import { Body, Controller, Get, HttpCode, Module, Param, Post, Query, Redirect, UseGuards } from '@nestjs/common'
import { ApiConflictResponse, ApiCreatedResponse, ApiHeader, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiQuery, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger'
import { SkipThrottle, Throttle } from '@nestjs/throttler'
import { Authenticated, CurrentUser, Public, Roles, type AuthUser } from '../auth/decorators.js'
import { MINUTE } from '../common/time.js'
import { uuidParam } from '../common/validation.js'
import { CouponsModule } from '../coupons/coupons.module.js'
import { DeliveryModule } from '../delivery/delivery.module.js'
import { MercadoPagoSignatureGuard } from '../payments/mercado-pago-signature.guard.js'
import { MercadoPagoService } from '../payments/mercado-pago.service.js'
import { AdminOrdersDto, AdminOrdersQuery, CheckoutInput, CheckoutResultDto, OrderSyncDto } from './orders.dto.js'
import { OrdersService } from './orders.service.js'

@ApiTags('Compra')
@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post('checkout')
  @Authenticated()
  @Throttle({ default: { limit: 10, ttl: MINUTE } })
  @ApiOperation({ summary: 'Iniciar compra', description: 'Cria o pedido e a página de pagamento do Mercado Pago.' })
  @ApiCreatedResponse({ type: CheckoutResultDto })
  @ApiNotFoundResponse({ description: 'Produto indisponível.' })
  @ApiConflictResponse({ description: 'A cliente já tem o produto.' })
  checkout(@CurrentUser() user: AuthUser, @Body() input: CheckoutInput) {
    return this.orders.checkout(user, input)
  }

  @Get('checkout/return')
  @Public()
  @Redirect()
  @ApiOperation({ summary: 'Retorno do Mercado Pago', description: 'Redireciona para o app (deep link) ou site.' })
  @ApiQuery({ name: 'pedido', format: 'uuid' })
  async return(@Query('pedido', uuidParam()) orderId: string) {
    return { url: await this.orders.returnUrl(orderId), statusCode: 302 }
  }

  @Post('orders/:id/sync')
  @HttpCode(200)
  @Public()
  @ApiOperation({ summary: 'Conferir o pagamento', description: 'Pública: o ID do pedido é imprevisível e a resposta não traz dados pessoais.' })
  @ApiOkResponse({ type: OrderSyncDto })
  sync(@Param('id', uuidParam()) id: string) {
    return this.orders.sync(id)
  }
}

@ApiTags('Compra')
@Public()
@SkipThrottle()
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly orders: OrdersService) {}

  @Post('mercadopago')
  @HttpCode(200)
  @UseGuards(MercadoPagoSignatureGuard)
  @ApiOperation({ summary: 'Notificação do Mercado Pago', description: 'Só aceita chamadas com assinatura HMAC válida.' })
  @ApiHeader({ name: 'x-signature', required: true })
  @ApiHeader({ name: 'x-request-id', required: true })
  @ApiOkResponse()
  @ApiUnauthorizedResponse({ description: 'Assinatura inválida.' })
  async mercadoPago(@Query('data.id') paymentId?: string, @Query('type') type?: string) {
    if (type === 'payment' && typeof paymentId === 'string' && /^\d{1,30}$/.test(paymentId)) await this.orders.handlePaymentNotification(paymentId)
    return { received: true }
  }
}

@ApiTags('Admin · Vendas')
@Roles('admin')
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'Listar pedidos' })
  @ApiOkResponse({ type: AdminOrdersDto })
  list(@Query() query: AdminOrdersQuery) {
    return this.orders.list(query)
  }
}

@Module({
  imports: [CouponsModule, DeliveryModule],
  controllers: [OrdersController, WebhooksController, AdminOrdersController],
  providers: [OrdersService, MercadoPagoService],
  exports: [OrdersService],
})
export class OrdersModule {}
