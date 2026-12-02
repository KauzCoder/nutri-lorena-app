import { BadRequestException, Global, Injectable, Module, type OnModuleInit } from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, rm, stat, writeFile } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { Env } from '../config/env.js'

const IMAGE_TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }

/** Reconhece o formato pelos primeiros bytes, sem confiar no nome ou tipo informado. */
function imageExtension(file: Buffer) {
  if (file.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return '.jpg'
  if (file.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png'
  if (file.toString('latin1', 0, 4) === 'RIFF' && file.toString('latin1', 8, 12) === 'WEBP') return '.webp'
  return null
}

/** Arquivos em disco: `media/` é público (imagens), `pdf/` é privado (só por link de download). */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly mediaDir: string
  private readonly pdfDir: string

  constructor(env: Env) {
    this.mediaDir = resolve(env.STORAGE_DIR, 'media')
    this.pdfDir = resolve(env.STORAGE_DIR, 'pdf')
  }

  async onModuleInit() {
    await mkdir(this.mediaDir, { recursive: true })
    await mkdir(this.pdfDir, { recursive: true })
  }

  async saveImage(file: Buffer) {
    const extension = imageExtension(file)
    if (!extension) throw new BadRequestException('Envie uma imagem JPG, PNG ou WebP.')
    const name = `${randomUUID()}${extension}`
    await writeFile(join(this.mediaDir, name), file, { flag: 'wx' })
    return `media/${name}`
  }

  async savePdf(file: Buffer) {
    if (file.toString('latin1', 0, 5) !== '%PDF-') throw new BadRequestException('Envie um arquivo PDF.')
    const name = `${randomUUID()}.pdf`
    await writeFile(join(this.pdfDir, name), file, { flag: 'wx' })
    return name
  }

  async removePdf(name: string) {
    const path = this.inside(this.pdfDir, name)
    if (path) await rm(path, { force: true })
  }

  async openImage(path: string) {
    const type = IMAGE_TYPES[extname(path).toLowerCase()]
    const file = type ? await this.open(this.mediaDir, path) : null
    return file && { ...file, type }
  }

  openPdf(name: string) {
    return this.open(this.pdfDir, name)
  }

  private async open(root: string, name: string) {
    const path = this.inside(root, name)
    const info = path ? await stat(path).catch(() => null) : null
    return path && info?.isFile() ? { stream: createReadStream(path), size: info.size } : null
  }

  /** Impede sair da pasta ("../"). */
  private inside(root: string, name: string) {
    if (name.includes('\0')) return null
    const path = resolve(root, name)
    return path.startsWith(root + sep) ? path : null
  }
}

@Global()
@Module({ providers: [StorageService], exports: [StorageService] })
export class StorageModule {}
