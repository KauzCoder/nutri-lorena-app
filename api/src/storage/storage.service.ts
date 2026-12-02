import { randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { BadRequestException, Global, Injectable, Logger, Module } from '@nestjs/common'
import { SECOND } from '../common/time.js'
import { Env } from '../config/env.js'

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}'
const PDF_PATH = new RegExp(`^pdf/${UUID}\\.pdf$`, 'i')
const IMAGE_PATH = new RegExp(`^media/${UUID}\\.(?:jpg|png|webp)$`, 'i')

const IMAGE_TYPES = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
} as const

/** Validade dos links assinados de download (a API confere o token antes de gerar). */
const DOWNLOAD_URL_TTL_SECONDS = 120

type StoredFile = {
  stream: ReturnType<typeof createReadStream>
  size: number
  type: string
}

type Area = 'pdf' | 'media'

/**
 * Arquivos: PDFs (privados, só por link de download) e imagens (públicas).
 *
 * - Disco (`STORAGE_DIR`): desenvolvimento, Docker e Render (com disco persistente).
 * - Supabase Storage (`SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`): Vercel e outros ambientes sem disco.
 *   Downloads e imagens viram redirecionamentos para o Storage, e PDFs grandes são enviados
 *   direto para ele por link assinado (a Vercel limita o corpo das requisições a ~4,5 MB).
 */
@Injectable()
export class StorageService {
  private readonly log = new Logger(StorageService.name)
  private readonly root: string
  private readonly supabase: { url: string; key: string; buckets: Record<Area, string> } | null

  constructor(env: Env) {
    this.root = resolve(env.STORAGE_DIR)
    this.supabase =
      env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY
        ? { url: env.SUPABASE_URL, key: env.SUPABASE_SERVICE_ROLE_KEY, buckets: { pdf: env.SUPABASE_PDF_BUCKET, media: env.SUPABASE_MEDIA_BUCKET } }
        : null
  }

  /** Arquivos ficam fora do servidor (Supabase Storage)? */
  get remote() {
    return this.supabase !== null
  }

  async savePdf(file: Buffer): Promise<string> {
    if (!isPdf(file)) throw new BadRequestException('Envie um arquivo PDF válido.')
    const path = `pdf/${randomUUID()}.pdf`
    await this.save(path, file, 'application/pdf')
    return path
  }

  async removePdf(path: string): Promise<void> {
    const key = this.key(path, 'pdf')
    if (!key) throw new Error('Caminho de PDF inválido no armazenamento.')
    if (this.supabase) {
      const response = await this.call('DELETE', `/object/${this.supabase.buckets.pdf}`, { json: { prefixes: [key] } })
      if (!response.ok) this.log.warn(`Não foi possível remover ${key} do Storage (${response.status}).`)
      return
    }
    try {
      await unlink(this.diskPath(key))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }

  /** Só no disco. No Supabase use `pdfDownloadUrl`. */
  openPdf(path: string): Promise<StoredFile | null> {
    const key = this.key(path, 'pdf')
    return key && !this.supabase ? this.open(this.diskPath(key), 'application/pdf') : Promise.resolve(null)
  }

  /** Link temporário de download (Supabase). `null` = arquivo inexistente. */
  async pdfDownloadUrl(path: string, filename: string): Promise<string | null> {
    const key = this.key(path, 'pdf')
    if (!key || !this.supabase) return null
    const response = await this.call('POST', `/object/sign/${this.supabase.buckets.pdf}/${key}`, { json: { expiresIn: DOWNLOAD_URL_TTL_SECONDS } })
    if (!response.ok) return null
    const { signedURL } = (await response.json()) as { signedURL?: string }
    return signedURL ? `${this.supabase.url}/storage/v1${signedURL}&download=${encodeURIComponent(filename)}` : null
  }

  /** Envio direto ao Storage (PDFs grandes). Devolve o caminho a confirmar e o endereço para o PUT. */
  async createPdfUpload(): Promise<{ path: string; uploadUrl: string }> {
    if (!this.supabase) throw new BadRequestException('O envio direto só existe com o Supabase Storage. Use PUT /admin/ebooks/{id}/pdf.')
    const path = `pdf/${randomUUID()}.pdf`
    const response = await this.call('POST', `/object/upload/sign/${this.supabase.buckets.pdf}/${path}`)
    if (!response.ok) throw new Error(`Supabase Storage respondeu ${response.status} ao preparar o envio.`)
    const { url } = (await response.json()) as { url: string }
    return { path, uploadUrl: `${this.supabase.url}/storage/v1${url}` }
  }

  /** Confere se um PDF enviado direto ao Storage existe e é mesmo um PDF. */
  async isStoredPdf(path: string): Promise<boolean> {
    const key = this.key(path, 'pdf')
    if (!key || !this.supabase) return false
    const response = await this.call('GET', `/object/authenticated/${this.supabase.buckets.pdf}/${key}`, { headers: { Range: 'bytes=0-4' } })
    if (!response.ok) return false
    return isPdf(Buffer.from(await response.arrayBuffer()))
  }

  async saveImage(file: Buffer): Promise<string> {
    const extension = this.detectImage(file)
    if (!extension) throw new BadRequestException('Envie uma imagem JPG, PNG ou WebP válida.')
    const path = `media/${randomUUID()}.${extension}`
    await this.save(path, file, IMAGE_TYPES[extension])
    return path
  }

  /** Só no disco. No Supabase use `imageUrl`. */
  openImage(path: string): Promise<StoredFile | null> {
    const key = this.key(path, 'media')
    if (!key || this.supabase) return Promise.resolve(null)
    const lower = key.toLowerCase()
    const type = lower.endsWith('.png') ? IMAGE_TYPES.png : lower.endsWith('.webp') ? IMAGE_TYPES.webp : IMAGE_TYPES.jpg
    return this.open(this.diskPath(key), type)
  }

  /** Endereço público da imagem no Supabase. `null` = caminho inválido. */
  imageUrl(path: string): string | null {
    const key = this.key(path, 'media')
    return key && this.supabase ? `${this.supabase.url}/storage/v1/object/public/${this.supabase.buckets.media}/${key}` : null
  }

  private async save(key: string, contents: Buffer, type: string): Promise<void> {
    if (this.supabase) {
      const area: Area = key.startsWith('pdf/') ? 'pdf' : 'media'
      const response = await this.call('POST', `/object/${this.supabase.buckets[area]}/${key}`, {
        body: contents,
        headers: { 'Content-Type': type, 'x-upsert': 'false' },
      })
      if (!response.ok) throw new Error(`Supabase Storage respondeu ${response.status} ao salvar o arquivo.`)
      return
    }
    const filePath = this.diskPath(key)
    await mkdir(resolve(filePath, '..'), { recursive: true })
    await writeFile(filePath, contents, { flag: 'wx' })
  }

  private call(method: string, path: string, options: { json?: unknown; body?: Buffer; headers?: Record<string, string> } = {}) {
    const { url, key } = this.supabase!
    return fetch(`${url}/storage/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${key}`,
        apikey: key,
        ...(options.json !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
      body: options.json !== undefined ? JSON.stringify(options.json) : options.body ? new Uint8Array(options.body) : undefined,
      signal: AbortSignal.timeout(30 * SECOND),
    })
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
   * Caminho validado ("pdf/<uuid>.pdf", "media/<uuid>.png"). Aceita com ou sem a pasta: a rota
   * /media/<arquivo> não repete "media/", e PDFs antigos estão no banco só como "<uuid>.pdf".
   */
  private key(input: string, area: Area): string | null {
    const path = input.startsWith(`${area}/`) ? input : `${area}/${input}`
    return (area === 'pdf' ? PDF_PATH : IMAGE_PATH).test(path) ? path : null
  }

  private diskPath(key: string): string {
    const filePath = resolve(this.root, ...key.split('/'))
    const fromRoot = relative(this.root, filePath)
    if (fromRoot === '..' || fromRoot.startsWith(`..${sep}`) || isAbsolute(fromRoot)) throw new Error('Caminho fora do armazenamento.')
    return filePath
  }

  private detectImage(file: Buffer): keyof typeof IMAGE_TYPES | null {
    if (file.length >= 8 && file.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png'
    if (file.length >= 3 && file[0] === 0xff && file[1] === 0xd8 && file[2] === 0xff) return 'jpg'
    if (file.length >= 12 && file.toString('ascii', 0, 4) === 'RIFF' && file.toString('ascii', 8, 12) === 'WEBP') return 'webp'
    return null
  }
}

const isPdf = (file: Buffer) => file.length >= 5 && file.toString('ascii', 0, 5) === '%PDF-'

@Global()
@Module({ providers: [StorageService], exports: [StorageService] })
export class StorageModule {}
