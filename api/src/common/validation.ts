import { BadRequestException, NotFoundException, ParseUUIDPipe, ValidationPipe, type ValidationError } from '@nestjs/common'

const MESSAGES: Record<string, string> = {
  isString: 'deve ser um texto',
  isNotEmpty: 'é obrigatório',
  isEmail: 'deve ser um e-mail válido',
  isInt: 'deve ser um número inteiro',
  isNumber: 'deve ser um número com no máximo 2 casas decimais',
  isBoolean: 'deve ser verdadeiro ou falso',
  isEnum: 'tem um valor não permitido',
  isIn: 'tem um valor não permitido',
  isArray: 'deve ser uma lista',
  isUuid: 'deve ser um UUID',
  isIso8601: 'deve ser uma data ISO 8601',
  isLength: 'tem um tamanho não permitido',
  minLength: 'é curto demais',
  maxLength: 'é longo demais',
  min: 'está abaixo do mínimo',
  max: 'está acima do máximo',
  matches: 'está em um formato inválido',
  arrayMaxSize: 'tem itens demais',
  whitelistValidation: 'não é um campo aceito',
}

/** Mantém mensagens próprias dos DTOs e traduz as padrão do class-validator. */
function messagesOf(error: ValidationError): string[] {
  const own = Object.entries(error.constraints ?? {}).map(([key, message]) => {
    const isDefault = /^(each value in |property )/.test(message) || message.startsWith(`${error.property} `)
    return isDefault ? `O campo ${error.property} ${MESSAGES[key] ?? 'é inválido'}.` : message
  })
  return [...own, ...(error.children ?? []).flatMap(messagesOf)]
}

export const validationPipe = () =>
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    exceptionFactory: (errors) => new BadRequestException(errors.flatMap(messagesOf)),
  })

/** Parâmetro de rota UUID. ID malformado = não encontrado. */
export const uuidParam = () => new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException('Registro não encontrado.') })
