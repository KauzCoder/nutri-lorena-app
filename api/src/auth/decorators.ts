import { applyDecorators, createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common'
import { ApiBearerAuth, ApiForbiddenResponse, ApiUnauthorizedResponse } from '@nestjs/swagger'
import type { Request } from 'express'
import type { Role } from '../generated/prisma/client.js'

export const IS_PUBLIC = 'auth:public'
export const ROLES = 'auth:roles'

/** Usuária autenticada, colocada em `request.user` pelo JwtAuthGuard. */
export type AuthUser = { id: string; email: string; fullName: string; role: Role; sessionId: string }
export type AuthRequest = Request & { user?: AuthUser }

/** Libera a rota do JwtAuthGuard (toda rota é protegida por padrão). */
export const Public = () => SetMetadata(IS_PUBLIC, true)

/** Exige login. A proteção já é global: isto só documenta no Swagger. */
export const Authenticated = () =>
  applyDecorators(ApiBearerAuth(), ApiUnauthorizedResponse({ description: 'Access token ausente, inválido, expirado ou sessão encerrada.' }))

/** Restringe a rota aos papéis informados (RolesGuard). */
export const Roles = (...roles: Role[]) =>
  applyDecorators(SetMetadata(ROLES, roles), Authenticated(), ApiForbiddenResponse({ description: 'Seu perfil não tem acesso.' }))

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<AuthRequest>().user)
