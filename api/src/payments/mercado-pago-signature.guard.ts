import { Injectable, ServiceUnavailableException, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common'
import type { Request } from 'express'
import { hmacSha256, safeEqual } from '../common/crypto.js'
import { Env } from '../config/env.js'

/** Monta o texto que o Mercado Pago assina; partes ausentes ficam de fora. */
export function signatureManifest(dataId: string | undefined, requestId: string | undefined, ts: string) {
  return `${dataId ? `id:${dataId.toLowerCase()};` : ''}${requestId ? `request-id:${requestId};` : ''}ts:${ts};`
}

export function isValidSignature(secret: string, header: string, dataId: string | undefined, requestId: string | undefined) {
  const parts = new Map(header.split(',').map((part) => part.trim().split('=', 2) as [string, string]))
  const ts = parts.get('ts')
  const v1 = parts.get('v1')
  return !!ts && !!v1 && safeEqual(hmacSha256(secret, signatureManifest(dataId, requestId, ts)), v1)
}

/** Aceita o webhook somente com `x-signature` válida (HMAC com o segredo do painel do Mercado Pago). */
@Injectable()
export class MercadoPagoSignatureGuard implements CanActivate {
  constructor(private readonly env: Env) {}

  canActivate(ctx: ExecutionContext) {
    if (!this.env.MP_WEBHOOK_SECRET) throw new ServiceUnavailableException('Webhook não configurado.')
    const request = ctx.switchToHttp().getRequest<Request>()
    const one = (value: unknown) => (typeof value === 'string' ? value : undefined)
    const valid = isValidSignature(this.env.MP_WEBHOOK_SECRET, request.header('x-signature') ?? '', one(request.query['data.id']), request.header('x-request-id'))
    if (!valid) throw new UnauthorizedException('Assinatura inválida.')
    return true
  }
}
