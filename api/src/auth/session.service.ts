import { Injectable, Logger, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { randomToken, sha256 } from '../common/crypto.js'
import { DAY, fromNow, SECOND } from '../common/time.js'
import { Env } from '../config/env.js'
import { PrismaService, type Tx } from '../prisma/prisma.module.js'
import type { AuthUser } from './decorators.js'

export type ClientInfo = { ip?: string; userAgent?: string }
export type TokenPair = { accessToken: string; refreshToken: string; expiresIn: number; tokenType: 'Bearer' }

const JWT_OPTIONS = { issuer: 'nutri-lorena-api', audience: 'nutri-lorena-app' }

/**
 * Sessões e tokens.
 *
 * - Access token: JWT curto (15 min) com o ID da usuária (`sub`) e da sessão (`sid`).
 * - Refresh token: valor opaco, guardado só como hash e trocado a cada uso (rotação).
 *   Reapresentar um token já trocado, fora da tolerância, indica vazamento: a sessão inteira cai.
 */
@Injectable()
export class SessionService {
  private readonly log = new Logger(SessionService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly env: Env,
  ) {}

  /** Abre uma sessão (novo login) e devolve o primeiro par de tokens. */
  async open(userId: string, client: ClientInfo): Promise<TokenPair> {
    const session = await this.prisma.session.create({
      data: {
        userId,
        ip: client.ip?.slice(0, 64),
        userAgent: client.userAgent?.slice(0, 300),
        expiresAt: fromNow(this.env.SESSION_MAX_DAYS * DAY),
      },
    })
    return this.issue(this.prisma, session)
  }

  /** Troca o refresh token por um novo par. */
  async refresh(rawToken: string): Promise<TokenPair> {
    const invalid = () => new UnauthorizedException('Sua sessão expirou. Entre novamente.')
    const now = new Date()
    const token = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(rawToken) }, include: { session: true } })
    if (!token || token.expiresAt <= now || token.session.revokedAt || token.session.expiresAt <= now) throw invalid()

    const pair = await this.prisma.$transaction(async (tx) => {
      // A troca é atômica: de duas renovações simultâneas, só uma marca o token como usado.
      const claimed = await tx.refreshToken.updateMany({ where: { id: token.id, rotatedAt: null }, data: { rotatedAt: now } })
      if (claimed.count === 0 && !(await this.isWithinGrace(tx, token.id))) return null
      await tx.session.update({ where: { id: token.sessionId }, data: { lastUsedAt: now } })
      return this.issue(tx, token.session)
    })

    if (!pair) {
      this.log.warn(`Reuso de refresh token: sessão ${token.sessionId} encerrada.`)
      await this.revoke(token.sessionId)
      throw invalid()
    }
    return pair
  }

  /** Valida o access token e a sessão. `null` = não autenticada. */
  async authenticate(accessToken: string): Promise<AuthUser | null> {
    const payload = await this.jwt
      .verifyAsync<{ sub: string; sid: string }>(accessToken, { ...JWT_OPTIONS, secret: this.env.JWT_ACCESS_SECRET, algorithms: ['HS256'] })
      .catch(() => null)
    if (!payload?.sid) return null
    const session = await this.prisma.session.findUnique({ where: { id: payload.sid }, include: { user: true } })
    if (!session || session.userId !== payload.sub || session.revokedAt || session.expiresAt <= new Date()) return null
    const { id, email, fullName, role } = session.user
    return { id, email, fullName, role, sessionId: session.id }
  }

  async revoke(sessionId: string) {
    await this.prisma.session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date() } })
  }

  /** Encerra a sessão dona do refresh token, mesmo que ele já tenha sido trocado. */
  async revokeByRefreshToken(rawToken: string) {
    const token = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(rawToken) } })
    if (token) await this.revoke(token.sessionId)
  }

  async revokeAll(userId: string, options: { except?: string; tx?: Tx } = {}) {
    await (options.tx ?? this.prisma).session.updateMany({
      where: { userId, revokedAt: null, ...(options.except ? { id: { not: options.except } } : {}) },
      data: { revokedAt: new Date() },
    })
  }

  listActive(userId: string) {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: 'desc' },
      select: { id: true, userAgent: true, ip: true, createdAt: true, lastUsedAt: true },
    })
  }

  /** Encerra uma sessão da própria usuária. `false` = não existe ou é de outra pessoa. */
  async revokeOwn(userId: string, sessionId: string) {
    const { count } = await this.prisma.session.updateMany({ where: { id: sessionId, userId, revokedAt: null }, data: { revokedAt: new Date() } })
    return count > 0
  }

  private async isWithinGrace(tx: Tx, tokenId: string) {
    const { rotatedAt } = await tx.refreshToken.findUniqueOrThrow({ where: { id: tokenId } })
    return !!rotatedAt && Date.now() - rotatedAt.getTime() < this.env.REFRESH_REUSE_GRACE_SECONDS * SECOND
  }

  private async issue(tx: Tx, session: { id: string; userId: string; expiresAt: Date }): Promise<TokenPair> {
    const refreshToken = randomToken()
    const slidingLimit = fromNow(this.env.REFRESH_TOKEN_TTL_DAYS * DAY)
    await tx.refreshToken.create({
      data: {
        sessionId: session.id,
        tokenHash: sha256(refreshToken),
        expiresAt: slidingLimit < session.expiresAt ? slidingLimit : session.expiresAt,
      },
    })
    const expiresIn = this.env.ACCESS_TOKEN_TTL_SECONDS
    const accessToken = await this.jwt.signAsync(
      { sub: session.userId, sid: session.id },
      { ...JWT_OPTIONS, secret: this.env.JWT_ACCESS_SECRET, algorithm: 'HS256', expiresIn },
    )
    return { accessToken, refreshToken, expiresIn, tokenType: 'Bearer' }
  }
}
