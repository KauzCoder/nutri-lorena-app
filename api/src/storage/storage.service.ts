import { randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { BadRequestException, Global, Injectable, Module } from '@nestjs/common'
import { Env } from '../config/env.js'

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}'
const PDF_PATH = new RegExp(`^pdf/${UUID}\\.pdf$`, 'i')
const IMAGE_PATH = new RegExp(`^media/${UUID}\\.(?:jpg|png|webp)$`, 'i')

const IMAGE_TYPES = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
} as const

type StoredFile = {
  stream: ReturnType<typeof createReadStream>
  size: number
  type: string
}

@Injectable()
export class StorageService {
  private readonly root: string

  constructor(env: Env) {
    this.root = resolve(env.STORAGE_DIR)
  }

  async savePdf(file: Buffer): Promise<string> {
    if (file.length < 5 || file.toString('ascii', 0, 5) !== '%PDF-') {
      throw new BadRequestException('Envie um arquivo PDF válido.')
    }

    const path = `pdf/${randomUUID()}.pdf`
    await this.save(path, file)
    return path
  }

  async removePdf(path: string): Promise<void> {
    const filePath = this.resolvePath(path, 'pdf')
    if (!filePath) throw new Error('Caminho de PDF inválido no armazenamento.')
    try {
      await unlink(filePath)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }

  openPdf(path: string): Promise<StoredFile | null> {
    const filePath = this.resolvePath(path, 'pdf')
    return filePath ? this.open(filePath, 'application/pdf') : Promise.resolve(null)
  }

  async saveImage(file: Buffer): Promise<string> {
    const extension = this.detectImage(file)
    if (!extension) throw new BadRequestException('Envie uma imagem JPG, PNG ou WebP válida.')

    const path = `media/${randomUUID()}.${extension}`
    await this.save(path, file)
    return path
  }

  openImage(path: string): Promise<StoredFile | null> {
    const filePath = this.resolvePath(path, 'media')
    if (!filePath) return Promise.resolve(null)

    const normalizedPath = path.toLowerCase()
    const type = normalizedPath.endsWith('.png')
      ? IMAGE_TYPES.png
      : normalizedPath.endsWith('.webp')
        ? IMAGE_TYPES.webp
        : IMAGE_TYPES.jpg
    return this.open(filePath, type)
  }

  private async save(path: string, contents: Buffer): Promise<void> {
    const filePath = resolve(this.root, ...path.split('/'))
    await mkdir(resolve(filePath, '..'), { recursive: true })
    await writeFile(filePath, contents, { flag: 'wx' })
  }

  private async open(filePath: string, type: string): Promise<StoredFile | null> {
    let details
    try {
      details = await stat(filePath)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === 'ENOENT' || code === 'ENOTDIR') return null
      throw error
    }
    if (!details.isFile()) return null
    return { stream: createReadStream(filePath), size: details.size, type }
  }

  /**
   * Aceita o caminho com ou sem a pasta: a rota /media/<arquivo> não repete "media/", e os PDFs
   * gravados antes deste formato estão no banco só como "<uuid>.pdf". A validação segue a mesma.
   */
  private resolvePath(input: string, area: 'pdf' | 'media'): string | null {
    const path = input.startsWith(`${area}/`) ? input : `${area}/${input}`
    if (!(area === 'pdf' ? PDF_PATH : IMAGE_PATH).test(path)) return null

    const filePath = resolve(this.root, ...path.split('/'))
    const fromRoot = relative(this.root, filePath)
    if (fromRoot === '..' || fromRoot.startsWith(`..${sep}`) || isAbsolute(fromRoot)) return null
    return filePath
  }

  private detectImage(file: Buffer): keyof typeof IMAGE_TYPES | null {
    if (file.length >= 8 && file.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png'
    if (file.length >= 3 && file[0] === 0xff && file[1] === 0xd8 && file[2] === 0xff) return 'jpg'
    if (file.length >= 12 && file.toString('ascii', 0, 4) === 'RIFF' && file.toString('ascii', 8, 12) === 'WEBP') return 'webp'
    return null
  }
}

@Global()
@Module({ providers: [StorageService], exports: [StorageService] })
export class StorageModule {}
