export const SECOND = 1_000
export const MINUTE = 60 * SECOND
export const DAY = 24 * 60 * MINUTE

export const fromNow = (ms: number) => new Date(Date.now() + ms)

/** Início do dia atual em São Paulo (UTC-3, sem horário de verão). Mesma regra do app. */
export function startOfSaoPauloDay(now: Date = new Date()): Date {
  const offset = 3 * 60 * MINUTE
  const local = new Date(now.getTime() - offset)
  local.setUTCHours(0, 0, 0, 0)
  return new Date(local.getTime() + offset)
}
