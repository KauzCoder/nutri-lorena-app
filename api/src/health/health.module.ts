import { Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common'
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger'
import { SkipThrottle } from '@nestjs/throttler'
import { Public } from '../auth/decorators.js'
import { PrismaService } from '../prisma/prisma.module.js'

@ApiTags('Sistema')
@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Saúde da API e do banco' })
  @ApiOkResponse({ schema: { example: { status: 'ok' } } })
  @ApiServiceUnavailableResponse({ description: 'Banco fora do ar.' })
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`
    } catch {
      throw new ServiceUnavailableException('Banco de dados indisponível.')
    }
    return { status: 'ok' }
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
