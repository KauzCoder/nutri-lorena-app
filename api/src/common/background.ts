import { waitUntil } from '@vercel/functions'

/**
 * Trabalho que continua depois da resposta (ex.: e-mail). Num servidor comum a promessa segue
 * sozinha; na Vercel a função congela ao responder, então `waitUntil` a mantém viva até terminar.
 * Quem chama trata os próprios erros: aqui só garantimos que nada fica sem `catch`.
 */
export function runInBackground(task: Promise<unknown>) {
  const safe = task.catch(() => undefined)
  if (process.env.VERCEL) waitUntil(safe)
}
