import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common'
import { isEmail } from 'class-validator'
import { OAuth2Client } from 'google-auth-library'
import { Env } from '../config/env.js'

export type GoogleIdentity = { email: string; fullName: string }

@Injectable()
export class GoogleIdentityService {
  private readonly client = new OAuth2Client()

  constructor(private readonly env: Env) {}

  async verify(idToken: string): Promise<GoogleIdentity> {
    const audiences = [...new Set((this.env.GOOGLE_OAUTH_CLIENT_IDS ?? '').split(',').map((id) => id.trim()).filter(Boolean))]
    if (audiences.length === 0) throw new ServiceUnavailableException('O login com Google ainda não está configurado.')

    let payload
    try {
      payload = (await this.client.verifyIdToken({ idToken, audience: audiences })).getPayload()
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'name' in error && error.name === 'GaxiosError') {
        throw new ServiceUnavailableException('Não foi possível validar o token com o Google.')
      }
      throw new UnauthorizedException('O token do Google é inválido.')
    }

    const email = payload?.email?.trim().toLowerCase()
    if (!payload?.sub || !email || email.length > 254 || !isEmail(email) || payload.email_verified !== true) {
      throw new UnauthorizedException('O Google precisa confirmar o e-mail da conta.')
    }

    const fullName = payload.name?.trim().slice(0, 120) || email.slice(0, email.indexOf('@')) || 'Cliente'
    return { email, fullName }
  }
}
