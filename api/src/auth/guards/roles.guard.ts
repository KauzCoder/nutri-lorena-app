import { ForbiddenException, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Role } from '../../generated/prisma/client.js'
import { ROLES, type AuthRequest } from '../decorators.js'

/** Guard global: aplica @Roles(). O papel vem do banco (via JwtAuthGuard), nunca do token. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, [ctx.getHandler(), ctx.getClass()])
    if (!roles?.length) return true
    const { user } = ctx.switchToHttp().getRequest<AuthRequest>()
    if (!user || !roles.includes(user.role)) throw new ForbiddenException('Você não tem permissão para fazer isso.')
    return true
  }
}
