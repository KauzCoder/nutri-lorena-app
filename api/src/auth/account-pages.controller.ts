import { Body, Controller, Get, Header, HttpCode, HttpException, Post, Query } from '@nestjs/common'
import { ApiExcludeController } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import { escapeHtml, htmlPage } from '../common/html.js'
import { MINUTE } from '../common/time.js'
import { AuthService } from './auth.service.js'
import { Public } from './decorators.js'

const text = (value: unknown) => (typeof value === 'string' ? value.slice(0, 200) : '')
const tokenField = (token: string) => `<input type="hidden" name="token" value="${escapeHtml(token)}">`

/**
 * Páginas abertas pelos links dos e-mails. O GET nunca consome o token (antivírus e clientes de
 * e-mail visitam links sozinhos): a ação acontece no POST do formulário.
 */
@ApiExcludeController()
@Public()
@Throttle({ default: { limit: 10, ttl: MINUTE } })
@Controller('conta')
export class AccountPagesController {
  constructor(private readonly auth: AuthService) {}

  @Get('confirmar')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  confirmForm(@Query('token') token: unknown) {
    return htmlPage('Confirme seu e-mail', `<p>Falta só um passo para ativar sua conta.</p><form method="post" action="/conta/confirmar">${tokenField(text(token))}<button>Confirmar e-mail</button></form>`)
  }

  @Post('confirmar')
  @HttpCode(200)
  @Header('Content-Type', 'text/html; charset=utf-8')
  async confirm(@Body('token') token: unknown) {
    return this.result('Confirmação de e-mail', () => this.auth.verifyEmail(text(token)), 'Volte ao aplicativo e entre com seu e-mail e senha.')
  }

  @Get('redefinir-senha')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  resetForm(@Query('token') token: unknown) {
    return this.resetPage(text(token))
  }

  @Post('redefinir-senha')
  @HttpCode(200)
  @Header('Content-Type', 'text/html; charset=utf-8')
  async reset(@Body() body: Record<string, unknown> | undefined) {
    const token = text(body?.token)
    const password = typeof body?.password === 'string' ? body.password : ''
    if (password.length < 8 || password.length > 128) return this.resetPage(token, 'A senha precisa ter de 8 a 128 caracteres.')
    return this.result('Nova senha', () => this.auth.resetPassword({ token, password }), 'Volte ao aplicativo para entrar.')
  }

  private resetPage(token: string, error = '') {
    const warning = error ? `<p class="error">${escapeHtml(error)}</p>` : ''
    return htmlPage(
      'Crie uma nova senha',
      `${warning}<form method="post" action="/conta/redefinir-senha">${tokenField(token)}<label for="password">Nova senha (mínimo 8 caracteres)</label><input id="password" name="password" type="password" minlength="8" maxlength="128" autocomplete="new-password" required><button>Salvar senha</button></form>`,
    )
  }

  private async result(title: string, action: () => Promise<{ message: string }>, next: string) {
    try {
      const { message } = await action()
      return htmlPage(title, `<p>${escapeHtml(message)}</p><p>${escapeHtml(next)}</p>`)
    } catch (error) {
      if (!(error instanceof HttpException)) throw error
      return htmlPage(title, `<p class="error">${escapeHtml(error.message)}</p>`)
    }
  }
}
