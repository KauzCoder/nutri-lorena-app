import { BadRequestException, Controller, Get, Module, NotFoundException, Param, Post, Res, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { ApiBody, ApiConsumes, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger'
import { SkipThrottle } from '@nestjs/throttler'
import type { Response } from 'express'
import { Public, Roles } from '../auth/decorators.js'
import { StorageService } from '../storage/storage.service.js'

const MAX_IMAGE = 8 * 1024 * 1024

class MediaDto {
  @ApiProperty({ example: 'media/6f0c….webp', description: 'Use este valor no campo `image` de artigos e e-books.' }) path: string
}

@ApiTags('Mídia')
@Controller()
export class MediaController {
  constructor(private readonly storage: StorageService) {}

  @Get('media/*path')
  @Public()
  @SkipThrottle()
  @ApiOperation({ summary: 'Imagem pública' })
  @ApiOkResponse({ description: 'Conteúdo da imagem.' })
  async get(@Param('path') path: string | string[], @Res({ passthrough: true }) response: Response) {
    const name = Array.isArray(path) ? path.join('/') : path
    if (this.storage.remote) {
      // Supabase Storage: a imagem sai direto do bucket público (com cache da CDN).
      const url = this.storage.imageUrl(name)
      if (!url) throw new NotFoundException('Imagem não encontrada.')
      response.setHeader('Cache-Control', 'public, max-age=86400')
      response.redirect(301, url)
      return
    }
    const file = await this.storage.openImage(name)
    if (!file) throw new NotFoundException('Imagem não encontrada.')
    return new StreamableFile(file.stream, { type: file.type, length: file.size, disposition: 'inline' })
  }

  @Post('admin/media')
  @Roles('admin')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMAGE, files: 1 } }))
  @ApiOperation({ summary: 'Enviar imagem', description: 'JPG, PNG ou WebP de até 8 MB.' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @ApiCreatedResponse({ type: MediaDto })
  async upload(@UploadedFile() file?: Express.Multer.File): Promise<MediaDto> {
    if (!file) throw new BadRequestException('Envie o arquivo no campo "file".')
    return { path: await this.storage.saveImage(file.buffer) }
  }
}

@Module({ controllers: [MediaController] })
export class MediaModule {}
