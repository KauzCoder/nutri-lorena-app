import { Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { IS_PUBLIC, type AuthRequest } from '../decorators.js'
import { SessionService } from '../session.service.js'

/**
 * Guard global: toda rota exige `Authorization: Bearer <access token>`, exceto as marcadas com @Public().
 * Além da assinatura, confere no banco se a sessão continua ativa, então logout e troca de senha
 * valem na hora (sem esperar o access token vencer).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true

    const request = ctx.switchToHttp().getRequest<AuthRequest>()
    const [scheme, token] = (request.headers.authorization ?? '').split(' ')
    if (scheme?.toLowerCase() !== 'bearer' || !token) throw new UnauthorizedException('Entre na sua conta para continuar.')

    const user = await this.sessions.authenticate(token)
    if (!user) throw new UnauthorizedException('Sua sessão expirou. Entre novamente.')
    request.user = user
    return true
  }
}
